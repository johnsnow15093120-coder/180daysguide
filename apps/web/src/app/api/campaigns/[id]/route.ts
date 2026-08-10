import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

async function getOwned(workspaceId: string, id: string) {
  const campaign = await prisma.campaign.findFirst({ where: { id, workspaceId } });
  if (!campaign) throw new ApiError(404, "Campaign not found");
  return campaign;
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    await getOwned(workspaceId, params.id);

    const campaign = await prisma.campaign.findUnique({
      where: { id: params.id },
      include: {
        mailbox: { select: { id: true, name: true, email: true, status: true } },
        sequence: { include: { steps: { orderBy: { stepIndex: "asc" } } } },
        campaignLeads: { include: { lead: true }, orderBy: { createdAt: "desc" }, take: 200 },
      },
    });
    if (!campaign) throw new ApiError(404, "Campaign not found");

    const [sent, replies, positiveReplies, negativeReplies, bounces, unsubscribes, scheduled] = await Promise.all([
      prisma.emailMessage.count({ where: { campaignId: campaign.id, direction: "OUTBOUND", status: "SENT" } }),
      prisma.campaignLead.count({ where: { campaignId: campaign.id, status: "REPLIED" } }),
      prisma.emailMessage.count({ where: { campaignId: campaign.id, classification: { in: ["INTERESTED", "POSITIVE"] } } }),
      prisma.emailMessage.count({ where: { campaignId: campaign.id, classification: "NEGATIVE" } }),
      prisma.emailMessage.count({ where: { campaignId: campaign.id, isBounce: true } }),
      prisma.campaignLead.count({ where: { campaignId: campaign.id, stoppedReason: { contains: "UNSUBSCRIBE" } } }),
      prisma.emailMessage.count({ where: { campaignId: campaign.id, status: { in: ["SCHEDULED", "APPROVAL_PENDING", "QUEUED"] } } }),
    ]);

    return NextResponse.json({
      campaign,
      stats: { sent, replies, positiveReplies, negativeReplies, bounces, unsubscribes, scheduled },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

const updateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  dailyLimit: z.coerce.number().int().min(1).max(2000).optional(),
  sendingHoursStart: z.string().optional(),
  sendingHoursEnd: z.string().optional(),
  timezone: z.string().optional(),
  approvalMode: z.enum(["MANUAL", "APPROVAL", "AUTOMATIC"]).optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    await getOwned(workspaceId, params.id);
    const body = updateSchema.parse(await req.json());
    const campaign = await prisma.campaign.update({ where: { id: params.id }, data: body });
    return NextResponse.json({ campaign });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const campaign = await getOwned(workspaceId, params.id);
    if (campaign.status === "RUNNING") throw new ApiError(400, "Pause or stop the campaign before deleting it.");
    await prisma.campaign.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
