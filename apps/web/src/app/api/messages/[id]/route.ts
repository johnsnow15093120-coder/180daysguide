import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

const updateSchema = z.object({
  subject: z.string().min(1).max(500).optional(),
  bodyText: z.string().min(1).optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const message = await prisma.emailMessage.findFirst({ where: { id: params.id, workspaceId } });
    if (!message) throw new ApiError(404, "Message not found");
    if (!["DRAFT", "APPROVAL_PENDING"].includes(message.status)) {
      throw new ApiError(400, "Only draft or pending-approval messages can be edited");
    }
    const body = updateSchema.parse(await req.json());
    const updated = await prisma.emailMessage.update({ where: { id: params.id }, data: body });
    return NextResponse.json({ message: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
