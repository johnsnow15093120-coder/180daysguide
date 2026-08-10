import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError } from "@/lib/api";

const templateSchema = z.object({
  name: z.string().min(1).max(200),
  subject: z.string().min(1).max(500),
  body: z.string().min(1),
  category: z.string().max(100).optional(),
  tags: z.array(z.string()).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const templates = await prisma.template.findMany({ where: { workspaceId }, orderBy: { updatedAt: "desc" } });
    return NextResponse.json({ templates });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const body = templateSchema.parse(await req.json());
    const template = await prisma.template.create({ data: { ...body, workspaceId, tags: body.tags ?? [] } });
    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
