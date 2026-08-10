import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { suppressEmail, recordAuditLog, AuditActions } from "@mailpilot/shared";
import { requireAuthContext, handleApiError } from "@/lib/api";

export async function GET(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const suppressions = await prisma.suppression.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" }, take: 500 });
    return NextResponse.json({ suppressions });
  } catch (error) {
    return handleApiError(error);
  }
}

const createSchema = z.object({ email: z.string().email() });

export async function POST(req: NextRequest) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const body = createSchema.parse(await req.json());
    await suppressEmail(prisma, { workspaceId, email: body.email, reason: "MANUAL", source: "Manually added" });
    await recordAuditLog(prisma, {
      workspaceId,
      userId: user.id,
      action: AuditActions.LEAD_SUPPRESSED,
      entityType: "Suppression",
      metadata: { email: body.email },
    });
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
