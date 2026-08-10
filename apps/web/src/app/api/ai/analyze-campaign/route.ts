import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { getAIService, withAIRequestLogging } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

const schema = z.object({ campaignId: z.string().uuid() });

export async function POST(req: NextRequest) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const body = schema.parse(await req.json());
    const campaign = await prisma.campaign.findFirst({ where: { id: body.campaignId, workspaceId } });
    if (!campaign) throw new ApiError(404, "Campaign not found");

    const [sent, replies, positiveReplies, negativeReplies, bounces, unsubscribes] = await Promise.all([
      prisma.emailMessage.count({ where: { campaignId: campaign.id, direction: "OUTBOUND", status: "SENT" } }),
      prisma.campaignLead.count({ where: { campaignId: campaign.id, status: "REPLIED" } }),
      prisma.emailMessage.count({ where: { campaignId: campaign.id, classification: { in: ["INTERESTED", "POSITIVE"] } } }),
      prisma.emailMessage.count({ where: { campaignId: campaign.id, classification: "NEGATIVE" } }),
      prisma.emailMessage.count({ where: { campaignId: campaign.id, isBounce: true } }),
      prisma.campaignLead.count({ where: { campaignId: campaign.id, stoppedReason: { contains: "UNSUBSCRIBE" } } }),
    ]);

    const stats = { sent, replies, positiveReplies, negativeReplies, bounces, unsubscribes };

    const ai = getAIService();
    const analysis = await withAIRequestLogging(
      { workspaceId, userId: user.id, campaignId: campaign.id, type: "ANALYZE_CAMPAIGN", input: stats },
      () => ai.analyzeCampaign({ campaignName: campaign.name, stats }),
    );

    return NextResponse.json({ analysis, stats });
  } catch (error) {
    return handleApiError(error);
  }
}
