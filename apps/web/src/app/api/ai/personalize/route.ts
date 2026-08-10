import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { getAIService, withAIRequestLogging } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

const schema = z.object({
  leadId: z.string().uuid(),
  subject: z.string().min(1).max(500),
  body: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const body = schema.parse(await req.json());

    const [lead, workspace] = await Promise.all([
      prisma.lead.findFirst({ where: { id: body.leadId, workspaceId } }),
      prisma.workspace.findUnique({ where: { id: workspaceId } }),
    ]);
    if (!lead || !workspace) throw new ApiError(404, "Lead not found");

    const ai = getAIService();
    const draft = await withAIRequestLogging(
      { workspaceId, userId: user.id, leadId: lead.id, type: "PERSONALIZE_EMAIL", input: body },
      () => ai.personalizeEmail({ profile: workspace, lead, subject: body.subject, body: body.body }),
    );

    return NextResponse.json({ draft });
  } catch (error) {
    return handleApiError(error);
  }
}
