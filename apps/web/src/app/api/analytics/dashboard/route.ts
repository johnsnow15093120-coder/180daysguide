import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError } from "@/lib/api";

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export async function GET(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const todayStart = startOfDay(new Date());
    const fourteenDaysAgo = new Date(todayStart.getTime() - 13 * 24 * 3600_000);

    const [
      sentToday,
      repliesTotal,
      positiveReplies,
      negativeReplies,
      bounces,
      failedEmails,
      activeCampaigns,
      scheduledEmails,
      unsubscribes,
      mailboxes,
      recentAudit,
      upcomingSends,
    ] = await Promise.all([
      prisma.emailMessage.count({ where: { workspaceId, direction: "OUTBOUND", status: "SENT", sentAt: { gte: todayStart } } }),
      prisma.emailMessage.count({ where: { workspaceId, direction: "INBOUND" } }),
      prisma.emailMessage.count({ where: { workspaceId, classification: { in: ["INTERESTED", "POSITIVE"] } } }),
      prisma.emailMessage.count({ where: { workspaceId, classification: "NEGATIVE" } }),
      prisma.emailMessage.count({ where: { workspaceId, isBounce: true } }),
      prisma.emailMessage.count({ where: { workspaceId, direction: "OUTBOUND", status: "FAILED" } }),
      prisma.campaign.count({ where: { workspaceId, status: "RUNNING" } }),
      prisma.emailMessage.count({ where: { workspaceId, direction: "OUTBOUND", status: { in: ["SCHEDULED", "APPROVAL_PENDING", "QUEUED"] } } }),
      prisma.suppression.count({ where: { workspaceId, reason: "UNSUBSCRIBE" } }),
      prisma.mailbox.findMany({ where: { workspaceId }, select: { id: true, name: true, status: true, dailyLimit: true } }),
      prisma.auditLog.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" }, take: 10 }),
      prisma.emailMessage.findMany({
        where: { workspaceId, direction: "OUTBOUND", status: "SCHEDULED", scheduledAt: { gte: new Date() } },
        orderBy: { scheduledAt: "asc" },
        take: 8,
        include: { lead: true },
      }),
    ]);

    let remainingToday = 0;
    for (const mailbox of mailboxes) {
      const dayKey = todayStart.toISOString().slice(0, 10);
      const counter = await prisma.mailboxCounter.findUnique({
        where: { mailboxId_periodType_periodKey: { mailboxId: mailbox.id, periodType: "DAY", periodKey: dayKey } },
      });
      remainingToday += Math.max(0, mailbox.dailyLimit - (counter?.count ?? 0));
    }

    const sendingActivity: { date: string; sent: number }[] = [];
    const replyActivity: { date: string; replies: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const day = new Date(fourteenDaysAgo.getTime() + i * 24 * 3600_000);
      const nextDay = new Date(day.getTime() + 24 * 3600_000);
      const [sent, replies] = await Promise.all([
        prisma.emailMessage.count({
          where: { workspaceId, direction: "OUTBOUND", status: "SENT", sentAt: { gte: day, lt: nextDay } },
        }),
        prisma.emailMessage.count({
          where: { workspaceId, direction: "INBOUND", createdAt: { gte: day, lt: nextDay } },
        }),
      ]);
      const label = day.toISOString().slice(5, 10);
      sendingActivity.push({ date: label, sent });
      replyActivity.push({ date: label, replies });
    }

    const campaigns = await prisma.campaign.findMany({
      where: { workspaceId },
      select: { id: true, name: true, status: true },
      orderBy: { createdAt: "desc" },
      take: 6,
    });
    const campaignPerformance = await Promise.all(
      campaigns.map(async (c) => {
        const [sent, replies] = await Promise.all([
          prisma.emailMessage.count({ where: { campaignId: c.id, direction: "OUTBOUND", status: "SENT" } }),
          prisma.campaignLead.count({ where: { campaignId: c.id, status: "REPLIED" } }),
        ]);
        return { ...c, sent, replies, replyRate: sent > 0 ? Math.round((replies / sent) * 1000) / 10 : 0 };
      }),
    );

    return NextResponse.json({
      sentToday,
      remainingToday,
      repliesTotal,
      positiveReplies,
      negativeReplies,
      bounces,
      failedEmails,
      activeCampaigns,
      scheduledEmails,
      unsubscribes,
      sendingActivity,
      replyActivity,
      campaignPerformance,
      recentAudit,
      upcomingSends,
      mailboxHealth: mailboxes,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
