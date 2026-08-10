import { Worker, Job } from "bullmq";
import { prisma } from "@mailpilot/database";
import {
  QUEUE_NAMES,
  ImapSyncJobData,
  getRedisConnection,
  getQueues,
  fetchNewMessages,
  detectBounce,
  detectOutOfOffice,
  normalizeEmail,
  logger,
} from "@mailpilot/shared";
import { getImapConfig } from "../lib/mailboxCredentials";

const log = logger.child({ module: "worker.imap-sync" });

/**
 * Matches an inbound message to an existing outbound thread using Message-ID /
 * In-Reply-To / References headers first (RFC 5322 threading), falling back to
 * sender-address + mailbox correlation. Subject text is never the primary signal.
 */
async function matchThread(workspaceId: string, mailboxId: string, fromAddress: string, inReplyTo?: string, references?: string) {
  const candidateIds = [inReplyTo, ...(references ? references.split(/\s+/) : [])].filter(Boolean) as string[];

  if (candidateIds.length > 0) {
    const matchedMessage = await prisma.emailMessage.findFirst({
      where: { workspaceId, messageId: { in: candidateIds } },
    });
    if (matchedMessage) {
      return prisma.emailThread.findUnique({ where: { id: matchedMessage.threadId } });
    }
  }

  const normalizedFrom = normalizeEmail(fromAddress);
  const lead = await prisma.lead.findFirst({ where: { workspaceId, email: normalizedFrom } });
  if (lead) {
    return prisma.emailThread.findFirst({
      where: { workspaceId, mailboxId, leadId: lead.id },
      orderBy: { lastMessageAt: "desc" },
    });
  }
  return null;
}

export async function processImapSyncJob(job: Job<ImapSyncJobData>) {
  const mailbox = await prisma.mailbox.findUnique({ where: { id: job.data.mailboxId } });
  if (!mailbox) return { skipped: true };

  let imapConfig;
  try {
    imapConfig = getImapConfig(mailbox);
  } catch (error) {
    log.error({ err: error, mailboxId: mailbox.id }, "Failed to decrypt IMAP credentials");
    return { failed: true };
  }

  const sinceUid = mailbox.lastImapUid ?? 0;
  let messages;
  try {
    messages = await fetchNewMessages(imapConfig, sinceUid, 50);
  } catch (error) {
    log.error({ err: error, mailboxId: mailbox.id }, "IMAP sync failed");
    await prisma.mailbox.update({
      where: { id: mailbox.id },
      data: { status: "CONNECTION_FAILED", lastError: (error as Error).message },
    });
    throw error;
  }

  const queues = getQueues();
  let ingested = 0;
  let maxUid = sinceUid;

  for (const msg of messages) {
    maxUid = Math.max(maxUid, msg.uid);

    const existing = await prisma.emailMessage.findUnique({ where: { messageId: msg.messageId } });
    if (existing) continue; // already ingested (idempotent on Message-ID)

    const fromAddress = msg.from.match(/<(.+)>/)?.[1] ?? msg.from;
    if (normalizeEmail(fromAddress) === normalizeEmail(mailbox.email)) continue; // ignore self-sent

    const thread = await matchThread(mailbox.workspaceId, mailbox.id, fromAddress, msg.inReplyTo, msg.references);

    const bounce = detectBounce({ from: fromAddress, subject: msg.subject, bodyText: msg.text });
    const isOOO = detectOutOfOffice(msg.subject, msg.text);

    const lead = await prisma.lead.findFirst({
      where: { workspaceId: mailbox.workspaceId, email: normalizeEmail(fromAddress) },
    });

    const threadRecord =
      thread ??
      (await prisma.emailThread.create({
        data: {
          workspaceId: mailbox.workspaceId,
          mailboxId: mailbox.id,
          leadId: lead?.id,
          subject: msg.subject,
          status: "NEEDS_RESPONSE",
          isRead: false,
        },
      }));

    const created = await prisma.emailMessage.create({
      data: {
        workspaceId: mailbox.workspaceId,
        threadId: threadRecord.id,
        mailboxId: mailbox.id,
        leadId: lead?.id,
        campaignId: threadRecord.campaignId ?? undefined,
        direction: "INBOUND",
        messageId: msg.messageId,
        inReplyTo: msg.inReplyTo,
        references: msg.references,
        fromAddress,
        toAddress: msg.to,
        subject: msg.subject,
        bodyText: msg.text,
        bodyHtml: msg.html,
        headers: msg.headers,
        attachmentsMeta: msg.attachments,
        status: "SENT",
        sentAt: msg.date,
        isBounce: bounce.isBounce,
        bounceType: bounce.bounceType,
      },
    });

    await prisma.emailThread.update({
      where: { id: threadRecord.id },
      data: {
        status: bounce.isBounce ? threadRecord.status : "NEEDS_RESPONSE",
        isRead: false,
        lastMessageAt: msg.date,
      },
    });

    await prisma.emailEvent.create({
      data: {
        workspaceId: mailbox.workspaceId,
        messageId: created.id,
        type: bounce.isBounce
          ? bounce.bounceType === "HARD"
            ? "BOUNCED_HARD"
            : bounce.bounceType === "SOFT"
              ? "BOUNCED_SOFT"
              : "FAILED"
          : isOOO
            ? "OUT_OF_OFFICE"
            : "REPLIED",
      },
    });

    if (lead && !bounce.isBounce && !isOOO) {
      await prisma.lead.update({ where: { id: lead.id }, data: { status: "REPLIED" } });
      if (threadRecord.campaignId) {
        await prisma.campaignLead.updateMany({
          where: { campaignId: threadRecord.campaignId, leadId: lead.id, status: "ACTIVE" },
          data: { status: "REPLIED", repliedAt: new Date() },
        });
      }
    }

    if (bounce.isBounce) {
      await queues.bounceProcess.add(
        "process",
        { emailMessageId: created.id },
        { jobId: `bounce-${created.id}` },
      );
    } else if (!isOOO) {
      await queues.replyClassify.add(
        "classify",
        { emailMessageId: created.id },
        { jobId: `classify-${created.id}` },
      );
    }

    ingested += 1;
  }

  await prisma.mailbox.update({
    where: { id: mailbox.id },
    data: { lastImapUid: maxUid, lastImapSyncAt: new Date(), status: "CONNECTED", lastError: null },
  });

  return { ingested };
}

export function startImapSyncWorker() {
  return new Worker<ImapSyncJobData>(QUEUE_NAMES.IMAP_SYNC, async (job) => processImapSyncJob(job), {
    connection: getRedisConnection(),
    concurrency: 3,
  });
}
