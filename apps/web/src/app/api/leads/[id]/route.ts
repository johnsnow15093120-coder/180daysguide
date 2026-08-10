import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

const updateLeadSchema = z.object({
  firstName: z.string().max(120).optional(),
  lastName: z.string().max(120).optional(),
  company: z.string().max(200).optional(),
  jobTitle: z.string().max(200).optional(),
  website: z.string().max(300).optional(),
  linkedinUrl: z.string().max(300).optional(),
  companyDescription: z.string().max(2000).optional(),
  industry: z.string().max(200).optional(),
  location: z.string().max(200).optional(),
  customFields: z.record(z.string()).optional(),
  status: z.string().optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().max(5000).optional(),
});

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const lead = await prisma.lead.findFirst({ where: { id: params.id, workspaceId } });
    if (!lead) throw new ApiError(404, "Lead not found");
    return NextResponse.json({ lead });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const existing = await prisma.lead.findFirst({ where: { id: params.id, workspaceId } });
    if (!existing) throw new ApiError(404, "Lead not found");
    const body = updateLeadSchema.parse(await req.json());
    const lead = await prisma.lead.update({ where: { id: params.id }, data: body as any });
    return NextResponse.json({ lead });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const existing = await prisma.lead.findFirst({ where: { id: params.id, workspaceId } });
    if (!existing) throw new ApiError(404, "Lead not found");
    await prisma.lead.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
