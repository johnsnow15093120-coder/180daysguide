import type { PrismaClient, SuppressionReason } from "@mailpilot/database";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * The single suppression check every send path must call immediately before handing
 * an email to SMTP (section 19). Returns true if the address must never be sent to.
 */
export async function isSuppressed(db: PrismaClient, workspaceId: string, email: string): Promise<boolean> {
  const record = await db.suppression.findUnique({
    where: { workspaceId_email: { workspaceId, email: normalizeEmail(email) } },
  });
  return record !== null;
}

export async function suppressEmail(
  db: PrismaClient,
  params: { workspaceId: string; email: string; reason: SuppressionReason; source?: string },
): Promise<void> {
  const email = normalizeEmail(params.email);
  await db.suppression.upsert({
    where: { workspaceId_email: { workspaceId: params.workspaceId, email } },
    update: {},
    create: {
      workspaceId: params.workspaceId,
      email,
      reason: params.reason,
      source: params.source,
    },
  });

  const leadStatus =
    params.reason === "UNSUBSCRIBE"
      ? "UNSUBSCRIBED"
      : params.reason === "HARD_BOUNCE"
        ? "BOUNCED"
        : "SUPPRESSED";

  await db.lead.updateMany({
    where: { workspaceId: params.workspaceId, email },
    data: { status: leadStatus },
  });

  // Stop all active sequence progress for this lead so no further steps are scheduled.
  const leads = await db.lead.findMany({ where: { workspaceId: params.workspaceId, email }, select: { id: true } });
  if (leads.length > 0) {
    await db.campaignLead.updateMany({
      where: { leadId: { in: leads.map((l) => l.id) }, status: "ACTIVE" },
      data: { status: "SUPPRESSED", stoppedReason: `Suppressed: ${params.reason}` },
    });
  }
}
