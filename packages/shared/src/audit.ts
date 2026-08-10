import type { PrismaClient } from "@mailpilot/database";

export async function recordAuditLog(
  db: PrismaClient,
  params: {
    workspaceId: string;
    userId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  await db.auditLog.create({
    data: {
      workspaceId: params.workspaceId,
      userId: params.userId ?? undefined,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? undefined,
      metadata: (params.metadata ?? {}) as any,
    },
  });
}

export const AuditActions = {
  CAMPAIGN_CREATED: "CAMPAIGN_CREATED",
  CAMPAIGN_STARTED: "CAMPAIGN_STARTED",
  CAMPAIGN_PAUSED: "CAMPAIGN_PAUSED",
  CAMPAIGN_RESUMED: "CAMPAIGN_RESUMED",
  CAMPAIGN_STOPPED: "CAMPAIGN_STOPPED",
  MAILBOX_CONNECTED: "MAILBOX_CONNECTED",
  MAILBOX_CREATED: "MAILBOX_CREATED",
  MAILBOX_UPDATED: "MAILBOX_UPDATED",
  LEAD_IMPORTED: "LEAD_IMPORTED",
  LEAD_CREATED: "LEAD_CREATED",
  LEAD_SUPPRESSED: "LEAD_SUPPRESSED",
  EMAIL_GENERATED: "EMAIL_GENERATED",
  EMAIL_SENT: "EMAIL_SENT",
  EMAIL_APPROVED: "EMAIL_APPROVED",
  REPLY_RECEIVED: "REPLY_RECEIVED",
  AI_REPLY_GENERATED: "AI_REPLY_GENERATED",
  USER_LOGIN: "USER_LOGIN",
  USER_LOGOUT: "USER_LOGOUT",
  USER_SIGNUP: "USER_SIGNUP",
} as const;
