import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@mailpilot/database";
import { tryReserveMailboxCapacity, getMailboxUsage } from "../limits/rateLimiter";

/**
 * Integration test against a real Postgres instance (DATABASE_URL). Exercises the exact
 * concurrency guarantee required by the spec: "daily limits cannot be exceeded under
 * concurrent workers." The reservation uses a conditional row-level UPDATE, so this test
 * fires many concurrent reservations at once and asserts the count never exceeds the limit.
 */
describe("tryReserveMailboxCapacity (concurrency)", () => {
  let workspaceId: string;
  let mailboxId: string;

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: { email: `ratelimit-${randomUUID()}@test.local`, passwordHash: "x", name: "Test" },
    });
    const workspace = await prisma.workspace.create({
      data: { name: "Rate Limit Test", slug: `ratelimit-${randomUUID()}`, ownerId: owner.id },
    });
    workspaceId = workspace.id;
    const mailbox = await prisma.mailbox.create({
      data: {
        workspaceId,
        name: "Test Mailbox",
        email: "test@example.com",
        smtpHost: "smtp.example.com",
        smtpPort: 465,
        smtpUsername: "test",
        smtpPasswordEncrypted: "x",
        imapHost: "imap.example.com",
        imapPort: 993,
        imapUsername: "test",
        imapPasswordEncrypted: "x",
        dailyLimit: 5,
        hourlyLimit: 100,
      },
    });
    mailboxId = mailbox.id;
  });

  afterAll(async () => {
    await prisma.mailbox.deleteMany({ where: { workspaceId } });
    await prisma.workspace.delete({ where: { id: workspaceId } }).catch(() => undefined);
    await prisma.$disconnect();
  });

  it("never allows more than the daily limit to succeed, even with concurrent callers", async () => {
    const dailyLimit = 5;
    const attempts = 20;

    const results = await Promise.all(
      Array.from({ length: attempts }).map(() => tryReserveMailboxCapacity(prisma, mailboxId, dailyLimit, 100)),
    );

    const allowedCount = results.filter((r) => r.allowed).length;
    expect(allowedCount).toBe(dailyLimit);

    const usage = await getMailboxUsage(prisma, mailboxId);
    expect(usage.dailyCount).toBe(dailyLimit);
  });
});
