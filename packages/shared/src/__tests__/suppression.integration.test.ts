import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@mailpilot/database";
import { isSuppressed, suppressEmail, normalizeEmail } from "../suppression";

describe("suppression enforcement", () => {
  let workspaceId: string;
  const email = `suppress-${randomUUID()}@test.local`;

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: { email: `suppression-${randomUUID()}@test.local`, passwordHash: "x", name: "Test" },
    });
    const workspace = await prisma.workspace.create({
      data: { name: "Suppression Test", slug: `suppression-${randomUUID()}`, ownerId: owner.id },
    });
    workspaceId = workspace.id;
    await prisma.lead.create({ data: { workspaceId, email: normalizeEmail(email), status: "NEW" } });
  });

  afterAll(async () => {
    await prisma.lead.deleteMany({ where: { workspaceId } });
    await prisma.suppression.deleteMany({ where: { workspaceId } });
    await prisma.workspace.delete({ where: { id: workspaceId } }).catch(() => undefined);
    await prisma.$disconnect();
  });

  it("is not suppressed before any suppression action", async () => {
    expect(await isSuppressed(prisma, workspaceId, email)) .toBe(false);
  });

  it("becomes suppressed after an unsubscribe, and normalizes case/whitespace", async () => {
    await suppressEmail(prisma, { workspaceId, email: `  ${email.toUpperCase()}  `, reason: "UNSUBSCRIBE", source: "test" });
    expect(await isSuppressed(prisma, workspaceId, email)).toBe(true);

    const lead = await prisma.lead.findUnique({ where: { workspaceId_email: { workspaceId, email: normalizeEmail(email) } } });
    expect(lead?.status).toBe("UNSUBSCRIBED");
  });

  it("stops any active campaign sequence progress for the suppressed lead", async () => {
    const sequence = await prisma.sequence.create({
      data: { workspaceId, name: "Seq", steps: { create: [{ stepIndex: 0, name: "Step 1", subject: "Hi", body: "Hi" }] } },
    });
    const mailbox = await prisma.mailbox.create({
      data: {
        workspaceId, name: "MB", email: "mb@test.local",
        smtpHost: "h", smtpPort: 465, smtpUsername: "u", smtpPasswordEncrypted: "x",
        imapHost: "h", imapPort: 993, imapUsername: "u", imapPasswordEncrypted: "x",
      },
    });
    const lead = await prisma.lead.findUniqueOrThrow({ where: { workspaceId_email: { workspaceId, email: normalizeEmail(email) } } });
    const campaign = await prisma.campaign.create({
      data: { workspaceId, name: "C", mailboxId: mailbox.id, sequenceId: sequence.id, status: "RUNNING" },
    });
    const campaignLead = await prisma.campaignLead.create({
      data: { campaignId: campaign.id, leadId: lead.id, status: "ACTIVE" },
    });

    await suppressEmail(prisma, { workspaceId, email, reason: "MANUAL", source: "test" });

    const updated = await prisma.campaignLead.findUnique({ where: { id: campaignLead.id } });
    expect(updated?.status).toBe("SUPPRESSED");
  });
});
