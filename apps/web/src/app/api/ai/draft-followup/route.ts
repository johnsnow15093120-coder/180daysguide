import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { getAIService, withAIRequestLogging } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

const schema = z.object({
  threadId: z.string().uuid(),
  instruction: z.enum(["shorter", "more_professional", "friendlier"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const body = schema.parse(await req.json());

    const thread = await prisma.emailThread.findFirst({
      where: { id: body.threadId, workspaceId },
      include: { messages: { orderBy: { createdAt: "asc" } }, lead: true },
    });
    if (!thread) throw new ApiError(404, "Thread not found");

    const workspaceRecord = await prisma.workspace.findUnique({ where: { id: workspaceId } });
    if (!workspaceRecord) throw new ApiError(404, "Workspace not found");

    const ai = getAIService();
    const draft = await withAIRequestLogging(
      { workspaceId, userId: user.id, leadId: thread.leadId, type: "DRAFT_FOLLOWUP", input: body },
      () =>
        ai.draftFollowup({
          profile: workspaceRecord,
          lead: thread.lead ?? {},
          threadHistory: thread.messages.map((m) => ({ direction: m.direction, body: m.bodyText ?? "" })),
          instruction: body.instruction,
        }),
    );

    return NextResponse.json({ draft });
  } catch (error) {
    return handleApiError(error);
  }
}
