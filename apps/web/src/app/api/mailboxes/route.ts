import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { encryptSecret, getEnv, recordAuditLog, AuditActions } from "@mailpilot/shared";
import { requireAuthContext, handleApiError } from "@/lib/api";
import { serializeMailbox } from "@/lib/serializers";

const encryptionEnum = z.enum(["NONE", "SSL_TLS", "STARTTLS"]);

const createMailboxSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  smtpHost: z.string().min(1),
  smtpPort: z.coerce.number().int().min(1).max(65535),
  smtpUsername: z.string().min(1),
  smtpPassword: z.string().min(1),
  smtpSecure: encryptionEnum,
  imapHost: z.string().min(1),
  imapPort: z.coerce.number().int().min(1).max(65535),
  imapUsername: z.string().min(1),
  imapPassword: z.string().min(1),
  imapSecure: encryptionEnum,
  dailyLimit: z.coerce.number().int().min(1).max(2000).default(50),
  hourlyLimit: z.coerce.number().int().min(1).max(500).default(10),
  sendingTimezone: z.string().default("UTC"),
  sendingWindowStart: z.string().default("09:00"),
  sendingWindowEnd: z.string().default("17:00"),
  sendingDays: z.array(z.number().int().min(0).max(6)).default([1, 2, 3, 4, 5]),
  minDelaySeconds: z.coerce.number().int().min(0).max(3600).default(30),
  maxDelaySeconds: z.coerce.number().int().min(0).max(7200).default(180),
});

export async function GET(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const mailboxes = await prisma.mailbox.findMany({ where: { workspaceId }, orderBy: { createdAt: "asc" } });
    return NextResponse.json({ mailboxes: mailboxes.map(serializeMailbox) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const body = createMailboxSchema.parse(await req.json());
    const env = getEnv();

    const mailbox = await prisma.mailbox.create({
      data: {
        workspaceId,
        name: body.name,
        email: body.email,
        smtpHost: body.smtpHost,
        smtpPort: body.smtpPort,
        smtpUsername: body.smtpUsername,
        smtpPasswordEncrypted: encryptSecret(body.smtpPassword, env.ENCRYPTION_KEY),
        smtpSecure: body.smtpSecure,
        imapHost: body.imapHost,
        imapPort: body.imapPort,
        imapUsername: body.imapUsername,
        imapPasswordEncrypted: encryptSecret(body.imapPassword, env.ENCRYPTION_KEY),
        imapSecure: body.imapSecure,
        dailyLimit: body.dailyLimit,
        hourlyLimit: body.hourlyLimit,
        sendingTimezone: body.sendingTimezone,
        sendingWindowStart: body.sendingWindowStart,
        sendingWindowEnd: body.sendingWindowEnd,
        sendingDays: body.sendingDays,
        minDelaySeconds: body.minDelaySeconds,
        maxDelaySeconds: body.maxDelaySeconds,
        status: "UNTESTED",
      },
    });

    await recordAuditLog(prisma, {
      workspaceId,
      userId: user.id,
      action: AuditActions.MAILBOX_CREATED,
      entityType: "Mailbox",
      entityId: mailbox.id,
      metadata: { name: mailbox.name, email: mailbox.email },
    });

    return NextResponse.json({ mailbox: serializeMailbox(mailbox) }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
