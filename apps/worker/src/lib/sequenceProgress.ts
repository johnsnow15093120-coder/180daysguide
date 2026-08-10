import { prisma } from "@mailpilot/database";
import { nextSendWithinWindow } from "@mailpilot/shared";

/**
 * Called after a sequence step message is successfully sent. Advances the lead to the
 * next step (computing its due time from the mailbox's sending window) or marks the
 * lead's journey through this campaign as completed.
 */
export async function advanceCampaignLead(campaignId: string, leadId: string) {
  const campaignLead = await prisma.campaignLead.findUnique({
    where: { campaignId_leadId: { campaignId, leadId } },
  });
  if (!campaignLead || campaignLead.status !== "ACTIVE") return;

  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { mailbox: true, sequence: { include: { steps: { orderBy: { stepIndex: "asc" } } } } },
  });
  if (!campaign) return;

  const nextStepIndex = campaignLead.currentStep + 1;
  const nextStep = campaign.sequence.steps.find((s) => s.stepIndex === nextStepIndex);

  if (!nextStep) {
    await prisma.campaignLead.update({
      where: { id: campaignLead.id },
      data: { status: "COMPLETED", currentStep: nextStepIndex, nextSendAt: null },
    });
    return;
  }

  const delayMs = (nextStep.delayDays * 24 * 60 + nextStep.delayHours * 60) * 60 * 1000;
  const earliest = new Date(Date.now() + delayMs);
  const nextSendAt = nextSendWithinWindow(earliest, {
    timezone: campaign.mailbox.sendingTimezone,
    windowStart: campaign.sendingHoursStart,
    windowEnd: campaign.sendingHoursEnd,
    sendingDays: campaign.mailbox.sendingDays,
    minDelaySeconds: campaign.mailbox.minDelaySeconds,
    maxDelaySeconds: campaign.mailbox.maxDelaySeconds,
  });

  await prisma.campaignLead.update({
    where: { id: campaignLead.id },
    data: { currentStep: nextStepIndex, nextSendAt },
  });
}
