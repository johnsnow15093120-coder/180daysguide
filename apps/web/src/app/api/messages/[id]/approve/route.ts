import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import { getQueues, isSuppressed, nextSendWithinWindow, recordAuditLog, AuditActions } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const message = await prisma.emailMessage.findFirst({
      where: { id: params.id, workspaceId },
      include: { mailbox: true, campaign: true },
    });
    if (!message) throw new ApiError(404, "Message not found");
    if (!["DRAFT", "APPROVAL_PENDING"].includes(message.status)) {
      throw new ApiError(400, `Message cannot be approved from status ${message.status}`);
    }

    if (await isSuppressed(prisma, workspaceId, message.toAddress)) {
      await prisma.emailMessage.update({ where: { id: message.id }, data: { status: "SKIPPED", errorMessage: "Recipient is suppressed" } });
      throw new ApiError(400, "Recipient is suppressed and cannot be sent to.");
    }

    const mailbox = message.mailbox;
    const sendAt = nextSendWithinWindow(new Date(), {
      timezone: mailbox.sendingTimezone,
      windowStart: mailbox.sendingWindowStart,
      windowEnd: mailbox.sendingWindowEnd,
      sendingDays: mailbox.sendingDays,
      minDelaySeconds: mailbox.minDelaySeconds,
      maxDelaySeconds: mailbox.maxDelaySeconds,
    });

    await prisma.emailMessage.update({
      where: { id: message.id },
      data: {
        status: "SCHEDULED",
        scheduledAt: sendAt,
        approvedAt: new Date(),
        approvedById: user.id,
      },
    });

    const queues = getQueues();
    await queues.emailSend.add(
      "send",
      { emailMessageId: message.id, idempotencyKey: message.idempotencyKey ?? message.id },
      { jobId: message.id, delay: Math.max(0, sendAt.getTime() - Date.now()) },
    );

    await recordAuditLog(prisma, {
      workspaceId,
      userId: user.id,
      action: AuditActions.EMAIL_APPROVED,
      entityType: "EmailMessage",
      entityId: message.id,
    });

    return NextResponse.json({ success: true, scheduledAt: sendAt });
  } catch (error) {
    return handleApiError(error);
  }
}
