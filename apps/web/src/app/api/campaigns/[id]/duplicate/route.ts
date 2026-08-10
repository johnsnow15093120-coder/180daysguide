import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import { recordAuditLog, AuditActions } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const source = await prisma.campaign.findFirst({
      where: { id: params.id, workspaceId },
      include: { campaignLeads: true },
    });
    if (!source) throw new ApiError(404, "Campaign not found");

    const copy = await prisma.campaign.create({
      data: {
        workspaceId,
        name: `${source.name} (copy)`,
        description: source.description,
        mailboxId: source.mailboxId,
        sequenceId: source.sequenceId,
        dailyLimit: source.dailyLimit,
        sendingHoursStart: source.sendingHoursStart,
        sendingHoursEnd: source.sendingHoursEnd,
        timezone: source.timezone,
        approvalMode: source.approvalMode,
        status: "DRAFT",
        campaignLeads: {
          create: source.campaignLeads
            .filter((cl) => cl.status !== "SUPPRESSED")
            .map((cl) => ({ leadId: cl.leadId, status: "ACTIVE" as const, currentStep: 0 })),
        },
      },
    });

    await recordAuditLog(prisma, {
      workspaceId,
      userId: user.id,
      action: AuditActions.CAMPAIGN_CREATED,
      entityType: "Campaign",
      entityId: copy.id,
      metadata: { duplicatedFrom: source.id },
    });

    return NextResponse.json({ campaign: copy }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
