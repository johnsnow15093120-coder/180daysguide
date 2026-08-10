import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { getAIService, withAIRequestLogging } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

const schema = z.object({
  messageId: z.string().uuid().optional(),
  incomingSubject: z.string().optional(),
  incomingBody: z.string().optional(),
  originalSubject: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const body = schema.parse(await req.json());

    let input = { incomingSubject: body.incomingSubject ?? "", incomingBody: body.incomingBody ?? "", originalSubject: body.originalSubject };
    let leadId: string | undefined;

    if (body.messageId) {
      const message = await prisma.emailMessage.findFirst({ where: { id: body.messageId, workspaceId } });
      if (!message) throw new ApiError(404, "Message not found");
      input = { incomingSubject: message.subject, incomingBody: message.bodyText ?? "", originalSubject: undefined };
      leadId = message.leadId ?? undefined;
    }

    const ai = getAIService();
    const result = await withAIRequestLogging(
      { workspaceId, userId: user.id, leadId, type: "CLASSIFY_REPLY", input },
      () => ai.classifyReply(input),
    );

    if (body.messageId) {
      await prisma.emailMessage.update({
        where: { id: body.messageId },
        data: {
          classification: result.classification,
          classificationConfidence: result.confidence,
          classificationReason: result.reason,
        },
      });
    }

    return NextResponse.json({ result });
  } catch (error) {
    return handleApiError(error);
  }
}
