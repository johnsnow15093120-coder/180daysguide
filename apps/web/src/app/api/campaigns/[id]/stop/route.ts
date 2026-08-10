import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import { recordAuditLog, AuditActions } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const campaign = await prisma.campaign.findFirst({ where: { id: params.id, workspaceId } });
    if (!campaign) throw new ApiError(404, "Campaign not found");
    if (["COMPLETED", "STOPPED"].includes(campaign.status)) {
      throw new ApiError(400, "Campaign is already stopped");
    }

    await prisma.$transaction([
      prisma.campaign.update({ where: { id: campaign.id }, data: { status: "STOPPED" } }),
      prisma.campaignLead.updateMany({
        where: { campaignId: campaign.id, status: "ACTIVE" },
        data: { status: "STOPPED", stoppedReason: "Campaign stopped by user" },
      }),
      prisma.emailMessage.updateMany({
        where: { campaignId: campaign.id, status: { in: ["SCHEDULED", "APPROVAL_PENDING", "DRAFT", "QUEUED"] } },
        data: { status: "SKIPPED", errorMessage: "Campaign stopped before send" },
      }),
    ]);

    await recordAuditLog(prisma, {
      workspaceId,
      userId: user.id,
      action: AuditActions.CAMPAIGN_STOPPED,
      entityType: "Campaign",
      entityId: campaign.id,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
