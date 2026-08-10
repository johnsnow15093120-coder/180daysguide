import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import { recordAuditLog, AuditActions } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const campaign = await prisma.campaign.findFirst({ where: { id: params.id, workspaceId } });
    if (!campaign) throw new ApiError(404, "Campaign not found");
    if (campaign.status !== "RUNNING") throw new ApiError(400, "Only running campaigns can be paused");

    await prisma.campaign.update({ where: { id: campaign.id }, data: { status: "PAUSED" } });
    await recordAuditLog(prisma, {
      workspaceId,
      userId: user.id,
      action: AuditActions.CAMPAIGN_PAUSED,
      entityType: "Campaign",
      entityId: campaign.id,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
