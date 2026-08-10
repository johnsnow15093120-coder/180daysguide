import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError } from "@/lib/api";

export async function GET(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const { searchParams } = new URL(req.url);
    const campaignId = searchParams.get("campaignId") ?? undefined;
    const status = searchParams.get("status") ?? undefined;

    const messages = await prisma.emailMessage.findMany({
      where: {
        workspaceId,
        campaignId: campaignId || undefined,
        status: (status as any) || undefined,
        direction: "OUTBOUND",
      },
      include: { lead: true, sequenceStep: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    return NextResponse.json({ messages });
  } catch (error) {
    return handleApiError(error);
  }
}
