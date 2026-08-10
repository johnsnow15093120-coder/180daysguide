import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@mailpilot/database";
import { suppressEmail } from "@mailpilot/shared";
import { claimMessageForSending, processEmailSendJob } from "../workers/emailSend";

/**
 * Integration tests against a real Postgres instance. These directly exercise the two
 * hardest safety requirements from the spec:
 *   1. A retry can never send the same email twice (atomic claim).
 *   2. A suppressed lead can never receive a campaign email (checked immediately pre-send).
 */
describe("email send worker safety guarantees", () => {
  let workspaceId: string;
  let mailboxId: string;
  let threadId: string;

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: { email: `emailsend-${randomUUID()}@test.local`, passwordHash: "x", name: "Test" },
    });
    const workspace = await prisma.workspace.create({
      data: { name: "Email Send Test", slug: `emailsend-${randomUUID()}`, ownerId: owner.id },
    });
    workspaceId = workspace.id;

    const mailbox = await prisma.mailbox.create({
      data: {
        workspaceId,
        name: "Test Mailbox",
        email: "sender@test.local",
        smtpHost: "smtp.invalid.example",
        smtpPort: 465,
        smtpUsername: "test",
        smtpPasswordEncrypted: "unset",
        imapHost: "imap.invalid.example",
        imapPort: 993,
        imapUsername: "test",
        imapPasswordEncrypted: "unset",
        dailyLimit: 100,
        hourlyLimit: 100,
      },
    });
    mailboxId = mailbox.id;

    const thread = await prisma.emailThread.create({
      data: { workspaceId, mailboxId, subject: "Test thread" },
    });
    threadId = thread.id;
  });

  afterAll(async () => {
    await prisma.emailMessage.deleteMany({ where: { workspaceId } });
    await prisma.emailThread.deleteMany({ where: { workspaceId } });
    await prisma.mailbox.deleteMany({ where: { workspaceId } });
    await prisma.suppression.deleteMany({ where: { workspaceId } });
    await prisma.lead.deleteMany({ where: { workspaceId } });
    await prisma.workspace.delete({ where: { id: workspaceId } }).catch(() => undefined);
    await prisma.$disconnect();
  });

  it("only allows one concurrent claim to succeed for the same message (no double send on retry)", async () => {
    const message = await prisma.emailMessage.create({
      data: {
        workspaceId,
        threadId,
        mailboxId,
        direction: "OUTBOUND",
        messageId: `<${randomUUID()}@test.local>`,
        fromAddress: "sender@test.local",
        toAddress: "lead@test.local",
        subject: "Hello",
        bodyText: "Hi there",
        status: "SCHEDULED",
        idempotencyKey: randomUUID(),
      },
    });

    // Simulate a BullMQ retry: multiple workers racing to claim the same job/message.
    const results = await Promise.all([
      claimMessageForSending(message.id),
      claimMessageForSending(message.id),
      claimMessageForSending(message.id),
      claimMessageForSending(message.id),
      claimMessageForSending(message.id),
    ]);

    const successCount = results.filter(Boolean).length;
    expect(successCount).toBe(1);

    const final = await prisma.emailMessage.findUnique({ where: { id: message.id } });
    expect(final?.status).toBe("SENDING");
  });

  it("never sends to a suppressed recipient, even if a message was already queued", async () => {
    const suppressedEmail = `suppressed-${randomUUID()}@test.local`;
    await suppressEmail(prisma, { workspaceId, email: suppressedEmail, reason: "MANUAL", source: "test" });

    const message = await prisma.emailMessage.create({
      data: {
        workspaceId,
        threadId,
        mailboxId,
        direction: "OUTBOUND",
        messageId: `<${randomUUID()}@test.local>`,
        fromAddress: "sender@test.local",
        toAddress: suppressedEmail,
        subject: "Should never send",
        bodyText: "Should never send",
        status: "SCHEDULED",
        idempotencyKey: randomUUID(),
      },
    });

    const result = await processEmailSendJob({ data: { emailMessageId: message.id, idempotencyKey: message.idempotencyKey! } } as any);

    expect((result as any).skipped).toBe(true);
    expect((result as any).reason).toBe("SUPPRESSED");

    const final = await prisma.emailMessage.findUnique({ where: { id: message.id } });
    expect(final?.status).toBe("SKIPPED");
  });
});
