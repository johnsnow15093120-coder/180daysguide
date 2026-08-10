import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const existing = await prisma.suppression.findFirst({ where: { id: params.id, workspaceId } });
    if (!existing) throw new ApiError(404, "Suppression entry not found");
    await prisma.suppression.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
