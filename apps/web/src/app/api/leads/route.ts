import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { normalizeEmail, recordAuditLog, AuditActions } from "@mailpilot/shared";
import { requireAuthContext, handleApiError } from "@/lib/api";

const LEAD_STATUSES = [
  "NEW",
  "QUEUED",
  "CONTACTED",
  "REPLIED",
  "INTERESTED",
  "NOT_INTERESTED",
  "MEETING_BOOKED",
  "CUSTOMER",
  "UNSUBSCRIBED",
  "BOUNCED",
  "SUPPRESSED",
] as const;

const createLeadSchema = z.object({
  firstName: z.string().max(120).optional(),
  lastName: z.string().max(120).optional(),
  email: z.string().email(),
  company: z.string().max(200).optional(),
  jobTitle: z.string().max(200).optional(),
  website: z.string().max(300).optional(),
  linkedinUrl: z.string().max(300).optional(),
  companyDescription: z.string().max(2000).optional(),
  industry: z.string().max(200).optional(),
  location: z.string().max(200).optional(),
  customFields: z.record(z.string()).optional(),
  source: z.string().max(120).optional(),
  status: z.enum(LEAD_STATUSES).optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().max(5000).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query")?.trim();
    const status = searchParams.get("status");
    const tag = searchParams.get("tag");
    const sort = searchParams.get("sort") ?? "createdAt:desc";
    const page = Math.max(1, Number(searchParams.get("page") ?? "1"));
    const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") ?? "25")));

    const where: any = { workspaceId };
    if (status) where.status = status;
    if (tag) where.tags = { has: tag };
    if (query) {
      where.OR = [
        { email: { contains: query, mode: "insensitive" } },
        { firstName: { contains: query, mode: "insensitive" } },
        { lastName: { contains: query, mode: "insensitive" } },
        { company: { contains: query, mode: "insensitive" } },
      ];
    }

    const [field, direction] = sort.split(":");
    const orderBy = { [field || "createdAt"]: direction === "asc" ? "asc" : "desc" };

    const [leads, total] = await Promise.all([
      prisma.lead.findMany({ where, orderBy, skip: (page - 1) * pageSize, take: pageSize }),
      prisma.lead.count({ where }),
    ]);

    return NextResponse.json({ leads, total, page, pageSize });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const body = createLeadSchema.parse(await req.json());
    const email = normalizeEmail(body.email);

    const existing = await prisma.lead.findUnique({ where: { workspaceId_email: { workspaceId, email } } });
    if (existing) {
      return NextResponse.json({ error: "A lead with this email already exists in your workspace." }, { status: 409 });
    }

    const lead = await prisma.lead.create({
      data: { ...body, workspaceId, email, tags: body.tags ?? [] },
    });

    await recordAuditLog(prisma, {
      workspaceId,
      userId: user.id,
      action: AuditActions.LEAD_CREATED,
      entityType: "Lead",
      entityId: lead.id,
    });

    return NextResponse.json({ lead }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
