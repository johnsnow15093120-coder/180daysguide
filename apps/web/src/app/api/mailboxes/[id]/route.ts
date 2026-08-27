import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { encryptSecret, getEnv, recordAuditLog, AuditActions } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";
import { serializeMailbox } from "@/lib/serializers";

const encryptionEnum = z.enum(["NONE", "SSL_TLS", "STARTTLS"]);

const updateMailboxSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  email: z.string().email().optional(),
  smtpHost: z.string().min(1).optional(),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional(),
  smtpUsername: z.string().min(1).optional(),
  smtpPassword: z.string().min(1).optional(),
  smtpSecure: encryptionEnum.optional(),
  imapHost: z.string().min(1).optional(),
  imapPort: z.coerce.number().int().min(1).max(65535).optional(),
  imapUsername: z.string().min(1).optional(),
  imapPassword: z.string().min(1).optional(),
  imapSecure: encryptionEnum.optional(),
  dailyLimit: z.coerce.number().int().min(1).max(2000).optional(),
  hourlyLimit: z.coerce.number().int().min(1).max(500).optional(),
  sendingTimezone: z.string().optional(),
  sendingWindowStart: z.string().optional(),
  sendingWindowEnd: z.string().optional(),
  sendingDays: z.array(z.number().int().min(0).max(6)).optional(),
  minDelaySeconds: z.coerce.number().int().min(0).max(3600).optional(),
  maxDelaySeconds: z.coerce.number().int().min(0).max(7200).optional(),
});

async function getOwnedMailbox(workspaceId: string, id: string) {
  const mailbox = await prisma.mailbox.findFirst({ where: { id, workspaceId } });
  if (!mailbox) throw new ApiError(404, "Mailbox not found");
  return mailbox;
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const mailbox = await getOwnedMailbox(workspaceId, params.id);
    return NextResponse.json({ mailbox: serializeMailbox(mailbox) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    await getOwnedMailbox(workspaceId, params.id);
    const body = updateMailboxSchema.parse(await req.json());
    const env = getEnv();

    const { smtpPassword, imapPassword, ...rest } = body;
    const mailbox = await prisma.mailbox.update({
      where: { id: params.id },
      data: {
        ...rest,
        ...(smtpPassword ? { smtpPasswordEncrypted: encryptSecret(smtpPassword, env.ENCRYPTION_KEY) } : {}),
        ...(imapPassword ? { imapPasswordEncrypted: encryptSecret(imapPassword, env.ENCRYPTION_KEY) } : {}),
        status: "UNTESTED",
      },
    });

    await recordAuditLog(prisma, {
      workspaceId,
      userId: user.id,
      action: AuditActions.MAILBOX_UPDATED,
      entityType: "Mailbox",
      entityId: mailbox.id,
    });

    return NextResponse.json({ mailbox: serializeMailbox(mailbox) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    await getOwnedMailbox(workspaceId, params.id);
    const force = new URL(req.url).searchParams.get("force") === "true";

    const [campaigns, threadCount, messageCount] = await Promise.all([
      prisma.campaign.findMany({ where: { mailboxId: params.id }, select: { id: true, name: true } }),
      prisma.emailThread.count({ where: { mailboxId: params.id } }),
      prisma.emailMessage.count({ where: { mailboxId: params.id } }),
    ]);
    const hasDependents = campaigns.length > 0 || threadCount > 0 || messageCount > 0;

    if (hasDependents && !force) {
      const parts = [];
      if (campaigns.length) parts.push(`${campaigns.length} campaign${campaigns.length > 1 ? "s" : ""} (${campaigns.map((c) => c.name).join(", ")})`);
      if (threadCount) parts.push(`${threadCount} conversation thread${threadCount > 1 ? "s" : ""}`);
      if (messageCount) parts.push(`${messageCount} message${messageCount > 1 ? "s" : ""}`);
      throw new ApiError(
        409,
        `Can't delete — this mailbox is still used by ${parts.join(" and ")}. Confirm again to permanently delete the mailbox along with all of that history.`,
      );
    }

    if (force) {
      const campaignIds = campaigns.map((c) => c.id);
      await prisma.$transaction([
        prisma.aIRequest.updateMany({ where: { campaignId: { in: campaignIds } }, data: { campaignId: null } }),
        prisma.emailThread.deleteMany({ where: { mailboxId: params.id } }), // cascades EmailMessage -> EmailEvent
        prisma.emailMessage.deleteMany({ where: { mailboxId: params.id } }), // any stragglers without a thread
        prisma.campaign.deleteMany({ where: { id: { in: campaignIds } } }), // cascades CampaignLead
        prisma.mailbox.delete({ where: { id: params.id } }),
      ]);
    } else {
      await prisma.mailbox.delete({ where: { id: params.id } });
    }

    await recordAuditLog(prisma, {
      workspaceId,
      userId: user.id,
      action: "MAILBOX_DELETED",
      entityType: "Mailbox",
      entityId: params.id,
      metadata: { force, campaignsRemoved: campaigns.length },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
