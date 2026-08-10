import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const message = await prisma.emailMessage.findFirst({ where: { id: params.id, workspaceId } });
    if (!message) throw new ApiError(404, "Message not found");
    await prisma.emailMessage.update({
      where: { id: message.id },
      data: { status: "SKIPPED", errorMessage: "Rejected during approval" },
    });
    if (message.campaignId && message.leadId) {
      await prisma.campaignLead.updateMany({
        where: { campaignId: message.campaignId, leadId: message.leadId, status: "ACTIVE" },
        data: { status: "STOPPED", stoppedReason: "Draft rejected by user" },
      });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
