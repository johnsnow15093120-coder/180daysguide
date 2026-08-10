import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const thread = await prisma.emailThread.findFirst({
      where: { id: params.id, workspaceId },
      include: {
        lead: true,
        campaign: { select: { id: true, name: true } },
        mailbox: { select: { id: true, name: true, email: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!thread) throw new ApiError(404, "Thread not found");

    if (!thread.isRead) {
      await prisma.emailThread.update({ where: { id: thread.id }, data: { isRead: true } });
    }

    return NextResponse.json({ thread });
  } catch (error) {
    return handleApiError(error);
  }
}

const updateSchema = z.object({
  isRead: z.boolean().optional(),
  isStarred: z.boolean().optional(),
  status: z.enum(["OPEN", "NEEDS_RESPONSE", "RESPONDED", "ARCHIVED"]).optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const existing = await prisma.emailThread.findFirst({ where: { id: params.id, workspaceId } });
    if (!existing) throw new ApiError(404, "Thread not found");
    const body = updateSchema.parse(await req.json());
    const thread = await prisma.emailThread.update({ where: { id: params.id }, data: body });
    return NextResponse.json({ thread });
  } catch (error) {
    return handleApiError(error);
  }
}
