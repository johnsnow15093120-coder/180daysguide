import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

const stepSchema = z.object({
  name: z.string().min(1).max(200),
  subject: z.string().min(1).max(500),
  body: z.string().min(1),
  delayDays: z.coerce.number().int().min(0).max(90).default(0),
  delayHours: z.coerce.number().int().min(0).max(23).default(0),
  aiPersonalize: z.boolean().default(true),
});

const updateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  steps: z.array(stepSchema).min(1).optional(),
});

async function getOwned(workspaceId: string, id: string) {
  const sequence = await prisma.sequence.findFirst({ where: { id, workspaceId } });
  if (!sequence) throw new ApiError(404, "Sequence not found");
  return sequence;
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    await getOwned(workspaceId, params.id);
    const sequence = await prisma.sequence.findUnique({
      where: { id: params.id },
      include: { steps: { orderBy: { stepIndex: "asc" } } },
    });
    return NextResponse.json({ sequence });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    await getOwned(workspaceId, params.id);
    const body = updateSchema.parse(await req.json());

    const sequence = await prisma.$transaction(async (tx) => {
      if (body.steps) {
        await tx.sequenceStep.deleteMany({ where: { sequenceId: params.id } });
        await tx.sequenceStep.createMany({
          data: body.steps.map((s, index) => ({ ...s, sequenceId: params.id, stepIndex: index })),
        });
      }
      return tx.sequence.update({
        where: { id: params.id },
        data: { name: body.name, description: body.description },
        include: { steps: { orderBy: { stepIndex: "asc" } } },
      });
    });

    return NextResponse.json({ sequence });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    await getOwned(workspaceId, params.id);
    await prisma.sequence.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
