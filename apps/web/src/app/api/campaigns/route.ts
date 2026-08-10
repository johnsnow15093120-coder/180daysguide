import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { isSuppressed, recordAuditLog, AuditActions } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

const createCampaignSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  mailboxId: z.string().uuid(),
  sequenceId: z.string().uuid(),
  dailyLimit: z.coerce.number().int().min(1).max(2000).optional(),
  sendingHoursStart: z.string().default("09:00"),
  sendingHoursEnd: z.string().default("17:00"),
  timezone: z.string().default("UTC"),
  approvalMode: z.enum(["MANUAL", "APPROVAL", "AUTOMATIC"]).default("APPROVAL"),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  leadIds: z.array(z.string().uuid()).default([]),
  audienceStatus: z.string().optional(),
  audienceTag: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const campaigns = await prisma.campaign.findMany({
      where: { workspaceId },
      include: {
        mailbox: { select: { id: true, name: true, email: true, status: true } },
        sequence: { select: { id: true, name: true } },
        _count: { select: { campaignLeads: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const campaignsWithStats = await Promise.all(
      campaigns.map(async (c) => {
        const [sent, replies, bounces] = await Promise.all([
          prisma.emailMessage.count({ where: { campaignId: c.id, direction: "OUTBOUND", status: "SENT" } }),
          prisma.campaignLead.count({ where: { campaignId: c.id, status: "REPLIED" } }),
          prisma.emailMessage.count({ where: { campaignId: c.id, isBounce: true } }),
        ]);
        return { ...c, stats: { sent, replies, bounces, leadCount: c._count.campaignLeads } };
      }),
    );

    return NextResponse.json({ campaigns: campaignsWithStats });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const body = createCampaignSchema.parse(await req.json());

    const mailbox = await prisma.mailbox.findFirst({ where: { id: body.mailboxId, workspaceId } });
    if (!mailbox) throw new ApiError(404, "Mailbox not found");
    const sequence = await prisma.sequence.findFirst({
      where: { id: body.sequenceId, workspaceId },
      include: { steps: true },
    });
    if (!sequence) throw new ApiError(404, "Sequence not found");
    if (sequence.steps.length === 0) throw new ApiError(400, "Sequence must have at least one step");

    let leadIds = body.leadIds;
    if (leadIds.length === 0 && (body.audienceStatus || body.audienceTag)) {
      const where: any = { workspaceId };
      if (body.audienceStatus) where.status = body.audienceStatus;
      if (body.audienceTag) where.tags = { has: body.audienceTag };
      const leads = await prisma.lead.findMany({ where, select: { id: true } });
      leadIds = leads.map((l) => l.id);
    }

    // Filter out suppressed/unsubscribed leads at audience assembly time (defense in depth).
    const eligibleLeadIds: string[] = [];
    for (const leadId of leadIds) {
      const lead = await prisma.lead.findFirst({ where: { id: leadId, workspaceId } });
      if (!lead) continue;
      if (["UNSUBSCRIBED", "SUPPRESSED", "BOUNCED"].includes(lead.status)) continue;
      if (await isSuppressed(prisma, workspaceId, lead.email)) continue;
      eligibleLeadIds.push(leadId);
    }

    const campaign = await prisma.campaign.create({
      data: {
        workspaceId,
        name: body.name,
        description: body.description,
        mailboxId: body.mailboxId,
        sequenceId: body.sequenceId,
        dailyLimit: body.dailyLimit,
        sendingHoursStart: body.sendingHoursStart,
        sendingHoursEnd: body.sendingHoursEnd,
        timezone: body.timezone,
        approvalMode: body.approvalMode,
        startDate: body.startDate ? new Date(body.startDate) : undefined,
        endDate: body.endDate ? new Date(body.endDate) : undefined,
        status: "DRAFT",
        campaignLeads: {
          create: eligibleLeadIds.map((leadId) => ({ leadId, status: "ACTIVE" as const, currentStep: 0 })),
        },
      },
    });

    await recordAuditLog(prisma, {
      workspaceId,
      userId: user.id,
      action: AuditActions.CAMPAIGN_CREATED,
      entityType: "Campaign",
      entityId: campaign.id,
      metadata: { name: campaign.name, audienceSize: eligibleLeadIds.length },
    });

    return NextResponse.json({ campaign, audienceSize: eligibleLeadIds.length }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
