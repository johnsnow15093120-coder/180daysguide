import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { getAIService, withAIRequestLogging } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

const schema = z.object({ leadId: z.string().uuid() });

export async function POST(req: NextRequest) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const body = schema.parse(await req.json());
    const lead = await prisma.lead.findFirst({ where: { id: body.leadId, workspaceId } });
    if (!lead) throw new ApiError(404, "Lead not found");

    const ai = getAIService();
    const summary = await withAIRequestLogging(
      { workspaceId, userId: user.id, leadId: lead.id, type: "SUMMARIZE_LEAD", input: body },
      () => ai.summarizeLead({ lead }),
    );

    return NextResponse.json({ summary });
  } catch (error) {
    return handleApiError(error);
  }
}
