import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import {
  decryptSecret,
  isEncryptedPayload,
  getEnv,
  testSmtpConnection,
  testImapConnection,
  getQueues,
  recordAuditLog,
  AuditActions,
} from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const mailbox = await prisma.mailbox.findFirst({ where: { id: params.id, workspaceId } });
    if (!mailbox) throw new ApiError(404, "Mailbox not found");

    if (!isEncryptedPayload(mailbox.smtpPasswordEncrypted) || !isEncryptedPayload(mailbox.imapPasswordEncrypted)) {
      await prisma.mailbox.update({
        where: { id: mailbox.id },
        data: { status: "CONFIG_INCOMPLETE", lastTestedAt: new Date(), lastError: "SMTP/IMAP credentials have not been configured yet." },
      });
      return NextResponse.json({
        status: "CONFIG_INCOMPLETE",
        smtp: { success: false, status: "CONFIG_INCOMPLETE", message: "SMTP credentials have not been configured yet." },
        imap: { success: false, status: "CONFIG_INCOMPLETE", message: "IMAP credentials have not been configured yet." },
      });
    }

    const env = getEnv();

    const [smtpResult, imapResult] = await Promise.all([
      testSmtpConnection({
        host: mailbox.smtpHost,
        port: mailbox.smtpPort,
        username: mailbox.smtpUsername,
        password: decryptSecret(mailbox.smtpPasswordEncrypted, env.ENCRYPTION_KEY),
        secure: mailbox.smtpSecure,
      }),
      testImapConnection({
        host: mailbox.imapHost,
        port: mailbox.imapPort,
        username: mailbox.imapUsername,
        password: decryptSecret(mailbox.imapPasswordEncrypted, env.ENCRYPTION_KEY),
        secure: mailbox.imapSecure,
      }),
    ]);

    const bothOk = smtpResult.success && imapResult.success;
    const newStatus = bothOk
      ? "CONNECTED"
      : !smtpResult.success && smtpResult.status === "AUTH_FAILED"
        ? "AUTH_FAILED"
        : !imapResult.success && imapResult.status === "AUTH_FAILED"
          ? "AUTH_FAILED"
          : "CONNECTION_FAILED";

    await prisma.mailbox.update({
      where: { id: mailbox.id },
      data: {
        status: newStatus,
        lastTestedAt: new Date(),
        lastError: bothOk ? null : `SMTP: ${smtpResult.message} | IMAP: ${imapResult.message}`,
      },
    });

    if (bothOk) {
      const queues = getQueues();
      await queues.imapSync.add(
        "sync",
        { mailboxId: mailbox.id },
        { repeat: { every: 2 * 60_000 }, jobId: `imap-sync-${mailbox.id}` },
      );
      await recordAuditLog(prisma, {
        workspaceId,
        userId: user.id,
        action: AuditActions.MAILBOX_CONNECTED,
        entityType: "Mailbox",
        entityId: mailbox.id,
      });
    }

    return NextResponse.json({ smtp: smtpResult, imap: imapResult, status: newStatus });
  } catch (error) {
    return handleApiError(error);
  }
}
