import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError } from "@/lib/api";

const stepSchema = z.object({
  name: z.string().min(1).max(200),
  subject: z.string().min(1).max(500),
  body: z.string().min(1),
  delayDays: z.coerce.number().int().min(0).max(90).default(0),
  delayHours: z.coerce.number().int().min(0).max(23).default(0),
  aiPersonalize: z.boolean().default(true),
});

const sequenceSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  steps: z.array(stepSchema).min(1, "A sequence needs at least one step"),
});

export async function GET(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const sequences = await prisma.sequence.findMany({
      where: { workspaceId },
      include: { steps: { orderBy: { stepIndex: "asc" } }, _count: { select: { campaigns: true } } },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ sequences });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const body = sequenceSchema.parse(await req.json());
    const sequence = await prisma.sequence.create({
      data: {
        workspaceId,
        name: body.name,
        description: body.description,
        steps: {
          create: body.steps.map((s, index) => ({ ...s, stepIndex: index })),
        },
      },
      include: { steps: { orderBy: { stepIndex: "asc" } } },
    });
    return NextResponse.json({ sequence }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
