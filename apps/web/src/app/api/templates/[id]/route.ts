import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

const updateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  subject: z.string().min(1).max(500).optional(),
  body: z.string().min(1).optional(),
  category: z.string().max(100).optional(),
  tags: z.array(z.string()).optional(),
});

async function getOwned(workspaceId: string, id: string) {
  const template = await prisma.template.findFirst({ where: { id, workspaceId } });
  if (!template) throw new ApiError(404, "Template not found");
  return template;
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    await getOwned(workspaceId, params.id);
    const body = updateSchema.parse(await req.json());
    const template = await prisma.template.update({ where: { id: params.id }, data: body });
    return NextResponse.json({ template });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    await getOwned(workspaceId, params.id);
    await prisma.template.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
