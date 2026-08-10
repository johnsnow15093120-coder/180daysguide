import { Worker, Job } from "bullmq";
import { prisma } from "@mailpilot/database";
import {
  QUEUE_NAMES,
  AnalyticsAggregateJobData,
  getRedisConnection,
  recordAuditLog,
  logger,
} from "@mailpilot/shared";

const log = logger.child({ module: "worker.analytics-aggregate" });

const BOUNCE_RATE_THRESHOLD = 0.1;
const MIN_SAMPLE_SIZE = 10;

/**
 * Periodically reviews running campaigns for health signals (high bounce rate) and
 * auto-pauses campaigns that cross the safety threshold, notifying the workspace.
 * Per-campaign/day metrics themselves are computed live from EmailMessage/EmailEvent
 * via the analytics API — this worker's job is anomaly detection, not raw rollups.
 */
export async function processAnalyticsAggregateJob(job: Job<AnalyticsAggregateJobData>) {
  const where = job.data.workspaceId
    ? { workspaceId: job.data.workspaceId, status: "RUNNING" as const }
    : { status: "RUNNING" as const };

  const campaigns = await prisma.campaign.findMany({ where });
  let pausedCount = 0;

  for (const campaign of campaigns) {
    const [sent, bounced] = await Promise.all([
      prisma.emailMessage.count({ where: { campaignId: campaign.id, direction: "OUTBOUND", status: "SENT" } }),
      prisma.emailMessage.count({
        where: { campaignId: campaign.id, direction: "INBOUND", isBounce: true, bounceType: "HARD" },
      }),
    ]);

    if (sent < MIN_SAMPLE_SIZE) continue;
    const bounceRate = bounced / sent;
    if (bounceRate >= BOUNCE_RATE_THRESHOLD) {
      await prisma.campaign.update({ where: { id: campaign.id }, data: { status: "PAUSED" } });
      await prisma.notification.create({
        data: {
          workspaceId: campaign.workspaceId,
          type: "SENDING_PAUSED",
          title: `Campaign paused: high bounce rate`,
          message: `"${campaign.name}" was auto-paused after reaching a ${(bounceRate * 100).toFixed(1)}% bounce rate.`,
          metadata: { campaignId: campaign.id, bounceRate },
        },
      });
      await recordAuditLog(prisma, {
        workspaceId: campaign.workspaceId,
        action: "CAMPAIGN_AUTO_PAUSED_HIGH_BOUNCE",
        entityType: "Campaign",
        entityId: campaign.id,
        metadata: { bounceRate, sent, bounced },
      });
      pausedCount += 1;
      log.warn({ campaignId: campaign.id, bounceRate }, "Auto-paused campaign due to high bounce rate");
    }
  }

  return { reviewed: campaigns.length, paused: pausedCount };
}

export function startAnalyticsAggregateWorker() {
  return new Worker<AnalyticsAggregateJobData>(
    QUEUE_NAMES.ANALYTICS_AGGREGATE,
    async (job) => processAnalyticsAggregateJob(job),
    { connection: getRedisConnection(), concurrency: 1 },
  );
}
