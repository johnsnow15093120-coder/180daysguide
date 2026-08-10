import { Worker, Job } from "bullmq";
import { prisma } from "@mailpilot/database";
import {
  QUEUE_NAMES,
  BounceProcessJobData,
  getRedisConnection,
  suppressEmail,
  logger,
} from "@mailpilot/shared";

const log = logger.child({ module: "worker.bounce-process" });

export async function processBounceJob(job: Job<BounceProcessJobData>) {
  const message = await prisma.emailMessage.findUnique({
    where: { id: job.data.emailMessageId },
    include: { thread: true },
  });
  if (!message) return { skipped: true };

  const leadId = message.leadId ?? message.thread.leadId;
  if (!leadId) {
    log.warn({ messageId: message.id }, "Bounce received but no lead could be matched");
    return { skipped: true, reason: "NO_LEAD_MATCH" };
  }

  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) return { skipped: true };

  if (message.bounceType === "HARD") {
    await suppressEmail(prisma, {
      workspaceId: message.workspaceId,
      email: lead.email,
      reason: "HARD_BOUNCE",
      source: `Hard bounce detected (message ${message.id})`,
    });

    // Never continue sequence emails to a hard-bounced address (section 20).
    if (message.thread.campaignId) {
      await prisma.campaignLead.updateMany({
        where: { campaignId: message.thread.campaignId, leadId: lead.id },
        data: { status: "BOUNCED", stoppedReason: "Hard bounce" },
      });
    }

    await prisma.notification.create({
      data: {
        workspaceId: message.workspaceId,
        type: "HIGH_BOUNCE_RATE",
        title: "Hard bounce detected",
        message: `${lead.email} hard-bounced and has been suppressed.`,
        metadata: { leadId: lead.id, messageId: message.id },
      },
    });

    log.info({ leadId: lead.id }, "Lead suppressed after hard bounce");
  } else {
    await prisma.lead.updateMany({ where: { id: lead.id, status: { notIn: ["SUPPRESSED", "UNSUBSCRIBED"] } }, data: { status: "BOUNCED" } });
    log.info({ leadId: lead.id, bounceType: message.bounceType }, "Soft/unknown bounce recorded");
  }

  return { processed: true, bounceType: message.bounceType };
}

export function startBounceProcessWorker() {
  return new Worker<BounceProcessJobData>(QUEUE_NAMES.BOUNCE_PROCESS, async (job) => processBounceJob(job), {
    connection: getRedisConnection(),
    concurrency: 3,
  });
}
