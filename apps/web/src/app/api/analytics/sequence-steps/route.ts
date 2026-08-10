import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

export async function GET(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const { searchParams } = new URL(req.url);
    const campaignId = searchParams.get("campaignId");
    if (!campaignId) throw new ApiError(400, "campaignId is required");

    const campaign = await prisma.campaign.findFirst({
      where: { id: campaignId, workspaceId },
      include: { sequence: { include: { steps: { orderBy: { stepIndex: "asc" } } } } },
    });
    if (!campaign) throw new ApiError(404, "Campaign not found");

    const stepStats = await Promise.all(
      campaign.sequence.steps.map(async (step) => {
        const [sent, replied] = await Promise.all([
          prisma.emailMessage.count({ where: { sequenceStepId: step.id, direction: "OUTBOUND", status: "SENT" } }),
          prisma.emailMessage.count({
            where: { direction: "INBOUND", thread: { messages: { some: { sequenceStepId: step.id } } } },
          }),
        ]);
        return { stepId: step.id, name: step.name, stepIndex: step.stepIndex, sent, replied };
      }),
    );

    return NextResponse.json({ steps: stepStats });
  } catch (error) {
    return handleApiError(error);
  }
}
