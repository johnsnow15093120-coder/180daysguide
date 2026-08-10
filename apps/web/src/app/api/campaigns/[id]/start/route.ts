import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import { getQueues, recordAuditLog, AuditActions } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const campaign = await prisma.campaign.findFirst({
      where: { id: params.id, workspaceId },
      include: { mailbox: true, sequence: { include: { steps: true } }, campaignLeads: true },
    });
    if (!campaign) throw new ApiError(404, "Campaign not found");
    if (!["DRAFT", "PAUSED", "SCHEDULED"].includes(campaign.status)) {
      throw new ApiError(400, `Cannot start a campaign in ${campaign.status} status`);
    }
    if (campaign.mailbox.status !== "CONNECTED") {
      throw new ApiError(400, "Mailbox is not connected. Test the connection before starting this campaign.");
    }
    if (campaign.sequence.steps.length === 0) {
      throw new ApiError(400, "Sequence has no steps.");
    }
    if (campaign.campaignLeads.length === 0) {
      throw new ApiError(400, "Campaign has no leads in its audience.");
    }

    const startAt = campaign.startDate && campaign.startDate > new Date() ? campaign.startDate : new Date();

    await prisma.$transaction([
      prisma.campaign.update({ where: { id: campaign.id }, data: { status: "RUNNING" } }),
      prisma.campaignLead.updateMany({
        where: { campaignId: campaign.id, status: "ACTIVE", nextSendAt: null },
        data: { nextSendAt: startAt },
      }),
    ]);

    const queues = getQueues();
    await queues.sequenceScheduler.add("sweep-now", { campaignId: campaign.id }, { jobId: `sweep-${campaign.id}-${Date.now()}` });

    await recordAuditLog(prisma, {
      workspaceId,
      userId: user.id,
      action: AuditActions.CAMPAIGN_STARTED,
      entityType: "Campaign",
      entityId: campaign.id,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
