import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAIService, withAIRequestLogging } from "@mailpilot/shared";
import { requireAuthContext, handleApiError } from "@/lib/api";

const schema = z.object({
  subject: z.string().min(1).max(500),
  body: z.string().min(1),
  instruction: z.enum(["shorter", "more_professional", "friendlier", "rewrite"]),
});

export async function POST(req: NextRequest) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const body = schema.parse(await req.json());
    const ai = getAIService();
    const draft = await withAIRequestLogging(
      { workspaceId, userId: user.id, type: "REWRITE_EMAIL", input: body },
      () => ai.rewriteEmail(body),
    );
    return NextResponse.json({ draft });
  } catch (error) {
    return handleApiError(error);
  }
}
