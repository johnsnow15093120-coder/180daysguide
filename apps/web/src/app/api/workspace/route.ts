import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError } from "@/lib/api";

export async function GET(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
    return NextResponse.json({ workspace });
  } catch (error) {
    return handleApiError(error);
  }
}

const updateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  aiTone: z.string().max(60).optional(),
  aiWritingStyle: z.string().max(60).optional(),
  businessDescription: z.string().max(2000).optional(),
  targetCustomer: z.string().max(1000).optional(),
  valueProposition: z.string().max(1000).optional(),
  forbiddenClaims: z.string().max(1000).optional(),
  preferredCTA: z.string().max(300).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const body = updateSchema.parse(await req.json());
    const workspace = await prisma.workspace.update({ where: { id: workspaceId }, data: body });
    return NextResponse.json({ workspace });
  } catch (error) {
    return handleApiError(error);
  }
}
