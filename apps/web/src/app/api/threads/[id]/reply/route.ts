import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { getQueues, isSuppressed, generateMessageId, domainFromEmail, recordAuditLog, AuditActions } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

const schema = z.object({
  subject: z.string().min(1).max(500),
  body: z.string().min(1),
});

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const thread = await prisma.emailThread.findFirst({
      where: { id: params.id, workspaceId },
      include: { mailbox: true, messages: { orderBy: { createdAt: "desc" } }, lead: true },
    });
    if (!thread) throw new ApiError(404, "Thread not found");

    const toAddress = thread.lead?.email ?? thread.messages.find((m) => m.direction === "INBOUND")?.fromAddress;
    if (!toAddress) throw new ApiError(400, "Cannot determine recipient for this thread");

    if (await isSuppressed(prisma, workspaceId, toAddress)) {
      throw new ApiError(400, "This recipient is suppressed and cannot be emailed.");
    }

    const body = schema.parse(await req.json());
    const lastInbound = thread.messages.find((m) => m.direction === "INBOUND");
    const lastOutbound = thread.messages.find((m) => m.direction === "OUTBOUND");

    const idempotencyKey = `manual-reply-${thread.id}-${Date.now()}`;
    const message = await prisma.emailMessage.create({
      data: {
        workspaceId,
        threadId: thread.id,
        mailboxId: thread.mailboxId,
        leadId: thread.leadId,
        campaignId: thread.campaignId,
        direction: "OUTBOUND",
        messageId: generateMessageId(domainFromEmail(thread.mailbox.email)),
        inReplyTo: lastInbound?.messageId ?? lastOutbound?.messageId,
        references: lastInbound?.messageId ?? lastOutbound?.messageId,
        fromAddress: thread.mailbox.email,
        toAddress,
        subject: body.subject,
        bodyText: body.body,
        status: "SCHEDULED",
        scheduledAt: new Date(),
        idempotencyKey,
        approvedAt: new Date(),
        approvedById: user.id,
      },
    });

    const queues = getQueues();
    await queues.emailSend.add("send", { emailMessageId: message.id, idempotencyKey }, { jobId: message.id });

    await prisma.emailThread.update({ where: { id: thread.id }, data: { status: "RESPONDED", lastMessageAt: new Date() } });

    await recordAuditLog(prisma, {
      workspaceId,
      userId: user.id,
      action: AuditActions.EMAIL_SENT,
      entityType: "EmailMessage",
      entityId: message.id,
      metadata: { manualReply: true, threadId: thread.id },
    });

    return NextResponse.json({ message });
  } catch (error) {
    return handleApiError(error);
  }
}
