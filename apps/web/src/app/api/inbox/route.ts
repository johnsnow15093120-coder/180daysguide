import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError } from "@/lib/api";

export async function GET(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const { searchParams } = new URL(req.url);
    const filter = searchParams.get("filter");

    const where: any = { workspaceId };
    if (filter === "unread") where.isRead = false;
    if (filter === "starred") where.isStarred = true;
    if (filter === "needsResponse") where.status = "NEEDS_RESPONSE";

    const threads = await prisma.emailThread.findMany({
      where,
      include: {
        lead: true,
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
        _count: { select: { messages: true } },
      },
      orderBy: { lastMessageAt: "desc" },
      take: 100,
    });

    const withDraftFlag = await Promise.all(
      threads.map(async (t) => {
        const hasDraft = await prisma.emailMessage.count({
          where: { threadId: t.id, direction: "OUTBOUND", status: { in: ["DRAFT", "APPROVAL_PENDING"] } },
        });
        return { ...t, hasDraft: hasDraft > 0 };
      }),
    );

    return NextResponse.json({ threads: withDraftFlag });
  } catch (error) {
    return handleApiError(error);
  }
}
