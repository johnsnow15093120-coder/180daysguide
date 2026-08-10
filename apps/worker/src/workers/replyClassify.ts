import { Worker, Job } from "bullmq";
import { prisma } from "@mailpilot/database";
import {
  QUEUE_NAMES,
  ReplyClassifyJobData,
  getRedisConnection,
  getAIService,
  withAIRequestLogging,
  suppressEmail,
  logger,
} from "@mailpilot/shared";

const log = logger.child({ module: "worker.reply-classify" });

const LEAD_STATUS_BY_CLASSIFICATION: Record<string, string | undefined> = {
  INTERESTED: "INTERESTED",
  POSITIVE: "INTERESTED",
  NEGATIVE: "NOT_INTERESTED",
  WRONG_PERSON: "NOT_INTERESTED",
};

export async function processReplyClassifyJob(job: Job<ReplyClassifyJobData>) {
  const message = await prisma.emailMessage.findUnique({
    where: { id: job.data.emailMessageId },
    include: { thread: { include: { messages: { orderBy: { createdAt: "asc" } } } }, lead: true },
  });
  if (!message || message.direction !== "INBOUND") return { skipped: true };

  const originalOutbound = message.thread.messages.find(
    (m) => m.direction === "OUTBOUND" && m.messageId === message.inReplyTo,
  );

  const ai = getAIService();
  const result = await withAIRequestLogging(
    {
      workspaceId: message.workspaceId,
      leadId: message.leadId,
      campaignId: message.campaignId,
      type: "CLASSIFY_REPLY",
      input: { incomingSubject: message.subject, messageId: message.id },
    },
    () =>
      ai.classifyReply({
        incomingSubject: message.subject,
        incomingBody: message.bodyText ?? message.bodyHtml ?? "",
        originalSubject: originalOutbound?.subject,
      }),
  );

  await prisma.emailMessage.update({
    where: { id: message.id },
    data: {
      classification: result.classification,
      classificationConfidence: result.confidence,
      classificationReason: result.reason,
    },
  });

  if (result.classification === "UNSUBSCRIBE") {
    await suppressEmail(prisma, {
      workspaceId: message.workspaceId,
      email: message.fromAddress,
      reason: "UNSUBSCRIBE",
      source: `Reply classified as unsubscribe request (message ${message.id})`,
    });
    log.info({ messageId: message.id, from: message.fromAddress }, "Suppressed lead after unsubscribe reply");
  } else if (message.leadId) {
    const newStatus = LEAD_STATUS_BY_CLASSIFICATION[result.classification];
    if (newStatus) {
      await prisma.lead.update({ where: { id: message.leadId }, data: { status: newStatus as any } });
    }
  }

  if (result.classification === "INTERESTED" || result.classification === "POSITIVE") {
    await prisma.notification.create({
      data: {
        workspaceId: message.workspaceId,
        type: "POSITIVE_REPLY",
        title: "New positive reply",
        message: `${message.fromAddress} replied: "${(message.bodyText ?? "").slice(0, 120)}"`,
        metadata: { messageId: message.id, threadId: message.threadId },
      },
    });
  }

  return { classification: result.classification };
}

export function startReplyClassifyWorker() {
  return new Worker<ReplyClassifyJobData>(QUEUE_NAMES.REPLY_CLASSIFY, async (job) => processReplyClassifyJob(job), {
    connection: getRedisConnection(),
    concurrency: 3,
  });
}
