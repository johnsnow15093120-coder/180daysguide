import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import { getRedisConnection, isAIConfigured, getQueues } from "@mailpilot/shared";
import { requireAuthContext, handleApiError } from "@/lib/api";

type ComponentStatus = "Healthy" | "Degraded" | "Offline";

async function checkDatabase(): Promise<ComponentStatus> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return "Healthy";
  } catch {
    return "Offline";
  }
}

async function checkRedis(): Promise<ComponentStatus> {
  try {
    const redis = getRedisConnection();
    const pong = await redis.ping();
    return pong === "PONG" ? "Healthy" : "Degraded";
  } catch {
    return "Offline";
  }
}

export async function GET(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);

    const [database, redis, mailboxes] = await Promise.all([
      checkDatabase(),
      checkRedis(),
      prisma.mailbox.findMany({ where: { workspaceId }, select: { status: true } }),
    ]);

    const smtpStatus: ComponentStatus =
      mailboxes.length === 0 ? "Degraded" : mailboxes.every((m) => m.status === "CONNECTED") ? "Healthy" : mailboxes.some((m) => m.status === "CONNECTED") ? "Degraded" : "Offline";
    const imapStatus = smtpStatus;

    const claudeStatus: ComponentStatus = isAIConfigured() ? "Healthy" : "Degraded";

    let workersStatus: ComponentStatus = "Offline";
    try {
      const queues = getQueues();
      const repeatable = await queues.sequenceScheduler.getRepeatableJobs();
      workersStatus = repeatable.length > 0 ? "Healthy" : "Degraded";
    } catch {
      workersStatus = "Offline";
    }

    return NextResponse.json({
      database,
      redis,
      smtp: smtpStatus,
      imap: imapStatus,
      claude: claudeStatus,
      workers: workersStatus,
      claudeConfigured: isAIConfigured(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
