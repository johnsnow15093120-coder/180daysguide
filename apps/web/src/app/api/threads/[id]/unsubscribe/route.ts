import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import { suppressEmail, recordAuditLog, AuditActions } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const thread = await prisma.emailThread.findFirst({ where: { id: params.id, workspaceId }, include: { lead: true } });
    if (!thread) throw new ApiError(404, "Thread not found");
    const email = thread.lead?.email;
    if (!email) throw new ApiError(400, "No lead associated with this thread");

    await suppressEmail(prisma, { workspaceId, email, reason: "MANUAL", source: `Unsubscribed from inbox thread ${thread.id}` });
    await recordAuditLog(prisma, {
      workspaceId,
      userId: user.id,
      action: AuditActions.LEAD_SUPPRESSED,
      entityType: "Lead",
      entityId: thread.leadId ?? undefined,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
