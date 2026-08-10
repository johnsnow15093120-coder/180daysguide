import { Worker, Job } from "bullmq";
import { prisma } from "@mailpilot/database";
import {
  QUEUE_NAMES,
  EmailSendJobData,
  getRedisConnection,
  isSuppressed,
  sendMail,
  generateMessageId,
  domainFromEmail,
  tryReserveMailboxCapacity,
  releaseMailboxCapacity,
  isWithinSendingWindow,
  nextSendWithinWindow,
  recordAuditLog,
  AuditActions,
  logger,
} from "@mailpilot/shared";
import { getSmtpConfig } from "../lib/mailboxCredentials";
import { advanceCampaignLead } from "../lib/sequenceProgress";
import { getQueues } from "@mailpilot/shared";

const log = logger.child({ module: "worker.email-send" });

/**
 * Atomically claims an EmailMessage for sending. Returns true if this worker owns it.
 * Guards against: BullMQ retries after a crash, duplicate jobs, and races between
 * concurrent workers processing the same job id.
 */
export async function claimMessageForSending(messageId: string): Promise<boolean> {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    UPDATE "EmailMessage" SET status = 'SENDING', "updatedAt" = now()
    WHERE id = ${messageId}
      AND (status IN ('SCHEDULED', 'QUEUED') OR (status = 'SENDING' AND "updatedAt" < now() - interval '10 minutes'))
    RETURNING id
  `;
  return rows.length > 0;
}

export async function processEmailSendJob(job: Job<EmailSendJobData>) {
  const { emailMessageId } = job.data;

  const claimed = await claimMessageForSending(emailMessageId);
  if (!claimed) {
    log.info({ emailMessageId }, "Message already claimed/sent — skipping duplicate job (idempotent)");
    return { skipped: true, reason: "ALREADY_CLAIMED_OR_SENT" };
  }

  const message = await prisma.emailMessage.findUnique({
    where: { id: emailMessageId },
    include: { mailbox: true, lead: true, campaign: true, thread: true },
  });

  if (!message) {
    log.error({ emailMessageId }, "EmailMessage not found after claiming");
    return { skipped: true, reason: "NOT_FOUND" };
  }

  const fail = async (errorMessage: string, releaseCapacity: boolean) => {
    await prisma.emailMessage.update({
      where: { id: emailMessageId },
      data: { status: "FAILED", failedAt: new Date(), errorMessage },
    });
    if (releaseCapacity) {
      await releaseMailboxCapacity(prisma, message.mailboxId);
    }
  };

  const skip = async (reason: string) => {
    await prisma.emailMessage.update({
      where: { id: emailMessageId },
      data: { status: "SKIPPED", errorMessage: reason },
    });
  };

  // Defense-in-depth: re-check suppression immediately before send, even though the
  // scheduler already checked it. This is the check that must never be bypassed.
  if (await isSuppressed(prisma, message.workspaceId, message.toAddress)) {
    log.warn({ emailMessageId, to: message.toAddress }, "Blocked send — recipient is suppressed");
    await skip("Recipient is suppressed");
    return { skipped: true, reason: "SUPPRESSED" };
  }

  // Do not send to a lead who has replied since this message was generated.
  if (message.campaignId && message.leadId) {
    const campaignLead = await prisma.campaignLead.findUnique({
      where: { campaignId_leadId: { campaignId: message.campaignId, leadId: message.leadId } },
    });
    if (campaignLead && campaignLead.status !== "ACTIVE") {
      log.info({ emailMessageId, status: campaignLead.status }, "Blocked send — lead is no longer active in sequence");
      await skip(`Lead sequence status is ${campaignLead.status}`);
      return { skipped: true, reason: "LEAD_INACTIVE" };
    }

    const campaign = await prisma.campaign.findUnique({ where: { id: message.campaignId } });
    if (campaign && campaign.status !== "RUNNING") {
      log.info({ emailMessageId, campaignStatus: campaign.status }, "Campaign not running — re-queuing");
      await prisma.emailMessage.update({ where: { id: emailMessageId }, data: { status: "SCHEDULED" } });
      return { skipped: true, reason: "CAMPAIGN_NOT_RUNNING" };
    }
  }

  const mailbox = message.mailbox;

  if (!isWithinSendingWindow(new Date(), {
    timezone: mailbox.sendingTimezone,
    windowStart: mailbox.sendingWindowStart,
    windowEnd: mailbox.sendingWindowEnd,
    sendingDays: mailbox.sendingDays,
    minDelaySeconds: mailbox.minDelaySeconds,
    maxDelaySeconds: mailbox.maxDelaySeconds,
  })) {
    const next = nextSendWithinWindow(new Date(), {
      timezone: mailbox.sendingTimezone,
      windowStart: mailbox.sendingWindowStart,
      windowEnd: mailbox.sendingWindowEnd,
      sendingDays: mailbox.sendingDays,
      minDelaySeconds: mailbox.minDelaySeconds,
      maxDelaySeconds: mailbox.maxDelaySeconds,
    });
    log.info({ emailMessageId, next }, "Outside sending window — rescheduling");
    await prisma.emailMessage.update({
      where: { id: emailMessageId },
      data: { status: "SCHEDULED", scheduledAt: next },
    });
    const queues = getQueues();
    await queues.emailSend.add(
      "send",
      { emailMessageId, idempotencyKey: message.idempotencyKey ?? emailMessageId },
      { jobId: `${emailMessageId}:${next.getTime()}`, delay: Math.max(0, next.getTime() - Date.now()) },
    );
    return { rescheduled: true };
  }

  const capacity = await tryReserveMailboxCapacity(prisma, mailbox.id, mailbox.dailyLimit, mailbox.hourlyLimit);
  if (!capacity.allowed) {
    const retryAt = new Date(Date.now() + 15 * 60 * 1000);
    log.info({ emailMessageId, reason: capacity.reason }, "Mailbox capacity reached — rescheduling");
    await prisma.emailMessage.update({
      where: { id: emailMessageId },
      data: { status: "SCHEDULED", scheduledAt: retryAt },
    });
    const queues = getQueues();
    await queues.emailSend.add(
      "send",
      { emailMessageId, idempotencyKey: message.idempotencyKey ?? emailMessageId },
      { jobId: `${emailMessageId}:${retryAt.getTime()}`, delay: 15 * 60 * 1000 },
    );
    return { rescheduled: true, reason: capacity.reason };
  }

  let smtpConfig;
  try {
    smtpConfig = getSmtpConfig(mailbox);
  } catch (error) {
    await fail(`Mailbox credentials could not be decrypted: ${(error as Error).message}`, true);
    return { failed: true };
  }

  const messageIdHeader = generateMessageId(domainFromEmail(mailbox.email));

  const result = await sendMail(smtpConfig, {
    from: `${mailbox.name} <${mailbox.email}>`,
    to: message.toAddress,
    subject: message.subject,
    text: message.bodyText ?? undefined,
    html: message.bodyHtml ?? undefined,
    messageId: messageIdHeader,
    inReplyTo: message.inReplyTo ?? undefined,
    references: message.references ?? undefined,
  });

  if (!result.success) {
    await fail(result.errorMessage ?? "Unknown SMTP error", true);
    log.error({ emailMessageId, errorCode: result.errorCode }, "SMTP send failed");
    if (result.errorCode === "AUTH_FAILED" || result.errorCode === "CONNECTION_FAILED") {
      await prisma.mailbox.update({
        where: { id: mailbox.id },
        data: {
          status: result.errorCode === "AUTH_FAILED" ? "AUTH_FAILED" : "CONNECTION_FAILED",
          lastError: result.errorMessage,
        },
      });
    }
    throw new Error(result.errorMessage ?? "SMTP send failed");
  }

  await prisma.emailMessage.update({
    where: { id: emailMessageId },
    data: {
      status: "SENT",
      sentAt: new Date(),
      messageId: messageIdHeader,
    },
  });

  await prisma.emailEvent.create({
    data: { workspaceId: message.workspaceId, messageId: emailMessageId, type: "SENT" },
  });

  await prisma.emailThread.update({
    where: { id: message.threadId },
    data: { lastMessageAt: new Date() },
  });

  if (message.leadId) {
    await prisma.lead.updateMany({
      where: { id: message.leadId, status: "NEW" },
      data: { status: "CONTACTED" },
    });
  }

  if (message.campaignId && message.leadId) {
    await advanceCampaignLead(message.campaignId, message.leadId);
  }

  await recordAuditLog(prisma, {
    workspaceId: message.workspaceId,
    action: AuditActions.EMAIL_SENT,
    entityType: "EmailMessage",
    entityId: message.id,
    metadata: { to: message.toAddress, subject: message.subject },
  });

  log.info({ emailMessageId, to: message.toAddress }, "Email sent successfully");
  return { sent: true };
}

export function startEmailSendWorker() {
  return new Worker<EmailSendJobData>(
    QUEUE_NAMES.EMAIL_SEND,
    async (job) => processEmailSendJob(job),
    { connection: getRedisConnection(), concurrency: 5 },
  );
}
