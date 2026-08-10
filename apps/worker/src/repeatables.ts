import { prisma } from "@mailpilot/database";
import { getQueues, logger } from "@mailpilot/shared";

const log = logger.child({ module: "worker.repeatables" });

export async function scheduleRepeatableJobs() {
  const queues = getQueues();

  await queues.sequenceScheduler.add(
    "sweep",
    {},
    { repeat: { every: 60_000 }, jobId: "sequence-scheduler-sweep" },
  );

  await queues.analyticsAggregate.add(
    "sweep",
    {},
    { repeat: { every: 5 * 60_000 }, jobId: "analytics-aggregate-sweep" },
  );

  const mailboxes = await prisma.mailbox.findMany({ where: { status: { not: "CONFIG_INCOMPLETE" } } });
  for (const mailbox of mailboxes) {
    await queues.imapSync.add(
      "sync",
      { mailboxId: mailbox.id },
      { repeat: { every: 2 * 60_000 }, jobId: `imap-sync-${mailbox.id}` },
    );
  }

  log.info({ mailboxCount: mailboxes.length }, "Scheduled repeatable jobs");
}
