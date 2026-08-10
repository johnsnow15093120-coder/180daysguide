import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@mailpilot/database";
import { processDueLead } from "../workers/sequenceScheduler";

describe("sequence scheduler safety guarantees", () => {
  let workspaceId: string;
  let mailboxId: string;
  let sequenceId: string;

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: { email: `sequencer-${randomUUID()}@test.local`, passwordHash: "x", name: "Test" },
    });
    const workspace = await prisma.workspace.create({
      data: { name: "Sequencer Test", slug: `sequencer-${randomUUID()}`, ownerId: owner.id },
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
      },
    });
    mailboxId = mailbox.id;

    const sequence = await prisma.sequence.create({
      data: {
        workspaceId,
        name: "Test Sequence",
        steps: {
          create: [
            { stepIndex: 0, name: "Step 1", subject: "Hi {{first_name}}", body: "Hi {{first_name}}", aiPersonalize: false },
            { stepIndex: 1, name: "Step 2", subject: "Follow up", body: "Follow up", delayDays: 3, aiPersonalize: false },
          ],
        },
      },
    });
    sequenceId = sequence.id;
  });

  afterAll(async () => {
    await prisma.emailMessage.deleteMany({ where: { workspaceId } });
    await prisma.emailThread.deleteMany({ where: { workspaceId } });
    await prisma.campaignLead.deleteMany({ where: { campaign: { workspaceId } } });
    await prisma.campaign.deleteMany({ where: { workspaceId } });
    await prisma.sequence.deleteMany({ where: { workspaceId } });
    await prisma.mailbox.deleteMany({ where: { workspaceId } });
    await prisma.lead.deleteMany({ where: { workspaceId } });
    await prisma.workspace.delete({ where: { id: workspaceId } }).catch(() => undefined);
    await prisma.$disconnect();
  });

  it("does not generate a follow-up message for a lead who has already replied", async () => {
    const lead = await prisma.lead.create({
      data: { workspaceId, email: `replied-${randomUUID()}@test.local`, status: "REPLIED" },
    });
    const campaign = await prisma.campaign.create({
      data: {
        workspaceId,
        name: "Campaign",
        mailboxId,
        sequenceId,
        status: "RUNNING",
        approvalMode: "APPROVAL",
      },
    });
    const campaignLead = await prisma.campaignLead.create({
      data: { campaignId: campaign.id, leadId: lead.id, status: "ACTIVE", currentStep: 1, nextSendAt: new Date() },
    });

    await processDueLead(campaignLead.id);

    const messages = await prisma.emailMessage.findMany({ where: { campaignId: campaign.id } });
    expect(messages).toHaveLength(0);

    const updatedCampaignLead = await prisma.campaignLead.findUnique({ where: { id: campaignLead.id } });
    expect(updatedCampaignLead?.status).not.toBe("ACTIVE");
  });

  it("generates exactly one message per step even if the scheduler sweep runs multiple times (idempotent generation)", async () => {
    const lead = await prisma.lead.create({
      data: { workspaceId, email: `active-${randomUUID()}@test.local`, status: "NEW", firstName: "Jamie" },
    });
    const campaign = await prisma.campaign.create({
      data: {
        workspaceId,
        name: "Campaign 2",
        mailboxId,
        sequenceId,
        status: "RUNNING",
        approvalMode: "APPROVAL",
      },
    });
    const campaignLead = await prisma.campaignLead.create({
      data: { campaignId: campaign.id, leadId: lead.id, status: "ACTIVE", currentStep: 0, nextSendAt: new Date() },
    });

    await processDueLead(campaignLead.id);
    await processDueLead(campaignLead.id);
    await processDueLead(campaignLead.id);

    const messages = await prisma.emailMessage.findMany({ where: { campaignId: campaign.id } });
    expect(messages).toHaveLength(1);
    expect(messages[0].status).toBe("APPROVAL_PENDING");
  });
});
