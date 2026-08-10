import { Worker, Job } from "bullmq";
import { prisma } from "@mailpilot/database";
import {
  QUEUE_NAMES,
  SequenceSchedulerJobData,
  getRedisConnection,
  getQueues,
  isSuppressed,
  renderTemplate,
  leadToTemplateVariables,
  getAIService,
  withAIRequestLogging,
  nextSendWithinWindow,
  logger,
} from "@mailpilot/shared";

const log = logger.child({ module: "worker.sequence-scheduler" });

async function findOrCreateThread(params: {
  workspaceId: string;
  mailboxId: string;
  leadId: string;
  campaignId: string;
  subject: string;
}) {
  const existing = await prisma.emailThread.findFirst({
    where: { campaignId: params.campaignId, leadId: params.leadId },
  });
  if (existing) return existing;
  return prisma.emailThread.create({
    data: {
      workspaceId: params.workspaceId,
      mailboxId: params.mailboxId,
      leadId: params.leadId,
      campaignId: params.campaignId,
      subject: params.subject,
      status: "OPEN",
    },
  });
}

export async function processDueLead(campaignLeadId: string) {
  const campaignLead = await prisma.campaignLead.findUnique({
    where: { id: campaignLeadId },
    include: {
      lead: true,
      campaign: {
        include: {
          mailbox: true,
          workspace: true,
          sequence: { include: { steps: { orderBy: { stepIndex: "asc" } } } },
        },
      },
    },
  });
  if (!campaignLead || campaignLead.status !== "ACTIVE") return;
  const { campaign, lead } = campaignLead;
  if (campaign.status !== "RUNNING") return;

  // Hard rules: never generate/send to a suppressed or replied lead.
  if (await isSuppressed(prisma, campaign.workspaceId, lead.email)) {
    await prisma.campaignLead.update({
      where: { id: campaignLead.id },
      data: { status: "SUPPRESSED", stoppedReason: "Recipient is suppressed" },
    });
    return;
  }
  if (["REPLIED", "UNSUBSCRIBED", "BOUNCED", "SUPPRESSED"].includes(lead.status)) {
    await prisma.campaignLead.update({
      where: { id: campaignLead.id },
      data: { status: lead.status === "REPLIED" ? "REPLIED" : "STOPPED", stoppedReason: `Lead status is ${lead.status}` },
    });
    return;
  }

  const step = campaign.sequence.steps.find((s) => s.stepIndex === campaignLead.currentStep);
  if (!step) {
    await prisma.campaignLead.update({ where: { id: campaignLead.id }, data: { status: "COMPLETED" } });
    return;
  }

  const idempotencyKey = `${campaignLead.id}:${step.id}`;
  const alreadyExists = await prisma.emailMessage.findUnique({ where: { idempotencyKey } });
  if (alreadyExists) {
    log.debug({ idempotencyKey }, "Step message already generated — skipping duplicate generation");
    return;
  }

  const vars = leadToTemplateVariables(lead);
  const renderedSubject = renderTemplate(step.subject, vars);
  const renderedBody = renderTemplate(step.body, vars);

  let subject = renderedSubject;
  let body = renderedBody;
  let aiGenerated = false;

  if (step.aiPersonalize) {
    try {
      const ai = getAIService();
      const draft = await withAIRequestLogging(
        {
          workspaceId: campaign.workspaceId,
          leadId: lead.id,
          campaignId: campaign.id,
          type: "PERSONALIZE_EMAIL",
          input: { subject: renderedSubject, body: renderedBody, leadId: lead.id },
        },
        () =>
          ai.personalizeEmail({
            profile: campaign.workspace,
            lead,
            subject: renderedSubject,
            body: renderedBody,
          }),
      );
      subject = draft.subject;
      body = draft.body;
      aiGenerated = true;
    } catch (error) {
      log.error({ err: error, campaignLeadId }, "AI personalization failed — falling back to template");
    }
  }

  const thread = await findOrCreateThread({
    workspaceId: campaign.workspaceId,
    mailboxId: campaign.mailboxId,
    leadId: lead.id,
    campaignId: campaign.id,
    subject,
  });

  const previousMessage = await prisma.emailMessage.findFirst({
    where: { threadId: thread.id, direction: "OUTBOUND" },
    orderBy: { createdAt: "desc" },
  });

  const initialStatus =
    campaign.approvalMode === "AUTOMATIC" ? "SCHEDULED" : campaign.approvalMode === "MANUAL" ? "DRAFT" : "APPROVAL_PENDING";

  const message = await prisma.emailMessage.create({
    data: {
      workspaceId: campaign.workspaceId,
      threadId: thread.id,
      mailboxId: campaign.mailboxId,
      leadId: lead.id,
      campaignId: campaign.id,
      campaignLeadId: campaignLead.id,
      sequenceStepId: step.id,
      direction: "OUTBOUND",
      messageId: `<pending-${idempotencyKey}@mailpilot.local>`,
      inReplyTo: previousMessage?.messageId,
      references: previousMessage?.messageId,
      fromAddress: campaign.mailbox.email,
      toAddress: lead.email,
      subject,
      bodyText: body,
      status: initialStatus,
      idempotencyKey,
      aiGenerated,
      scheduledAt: campaign.approvalMode === "AUTOMATIC" ? campaignLead.nextSendAt : undefined,
    },
  });

  if (campaign.approvalMode === "AUTOMATIC") {
    const sendAt = nextSendWithinWindow(campaignLead.nextSendAt ?? new Date(), {
      timezone: campaign.mailbox.sendingTimezone,
      windowStart: campaign.sendingHoursStart,
      windowEnd: campaign.sendingHoursEnd,
      sendingDays: campaign.mailbox.sendingDays,
      minDelaySeconds: campaign.mailbox.minDelaySeconds,
      maxDelaySeconds: campaign.mailbox.maxDelaySeconds,
    });
    const queues = getQueues();
    await queues.emailSend.add(
      "send",
      { emailMessageId: message.id, idempotencyKey },
      { jobId: message.id, delay: Math.max(0, sendAt.getTime() - Date.now()) },
    );
  }

  // Clear nextSendAt until the message is actually sent (advanceCampaignLead sets the next one).
  await prisma.campaignLead.update({ where: { id: campaignLead.id }, data: { nextSendAt: null } });
}

export async function processSequenceSchedulerJob(job: Job<SequenceSchedulerJobData>) {
  const where = job.data.campaignId
    ? { campaignId: job.data.campaignId, status: "RUNNING" as const }
    : { status: "RUNNING" as const };

  const campaigns = await prisma.campaign.findMany({ where, select: { id: true } });
  let processed = 0;
  for (const campaign of campaigns) {
    const dueLeads = await prisma.campaignLead.findMany({
      where: { campaignId: campaign.id, status: "ACTIVE", nextSendAt: { lte: new Date() } },
      select: { id: true },
      take: 200,
    });
    for (const dl of dueLeads) {
      try {
        await processDueLead(dl.id);
        processed += 1;
      } catch (error) {
        log.error({ err: error, campaignLeadId: dl.id }, "Failed to process due sequence lead");
      }
    }
  }
  return { processed };
}

export function startSequenceSchedulerWorker() {
  return new Worker<SequenceSchedulerJobData>(
    QUEUE_NAMES.SEQUENCE_SCHEDULER,
    async (job) => processSequenceSchedulerJob(job),
    { connection: getRedisConnection(), concurrency: 1 },
  );
}
