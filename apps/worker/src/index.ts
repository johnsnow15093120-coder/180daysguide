import { getEnv, logger } from "@mailpilot/shared";
import { startEmailSendWorker } from "./workers/emailSend";
import { startSequenceSchedulerWorker } from "./workers/sequenceScheduler";
import { startImapSyncWorker } from "./workers/imapSync";
import { startReplyClassifyWorker } from "./workers/replyClassify";
import { startBounceProcessWorker } from "./workers/bounceProcess";
import { startAnalyticsAggregateWorker } from "./workers/analyticsAggregate";
import { scheduleRepeatableJobs } from "./repeatables";

const log = logger.child({ module: "worker.main" });

async function main() {
  getEnv(); // fail fast on missing/invalid configuration

  const workers = [
    startEmailSendWorker(),
    startSequenceSchedulerWorker(),
    startImapSyncWorker(),
    startReplyClassifyWorker(),
    startBounceProcessWorker(),
    startAnalyticsAggregateWorker(),
  ];

  for (const worker of workers) {
    worker.on("failed", (job, err) => {
      log.error({ queue: worker.name, jobId: job?.id, err: err.message }, "Job failed");
    });
    worker.on("error", (err) => {
      log.error({ queue: worker.name, err: err.message }, "Worker error");
    });
  }

  await scheduleRepeatableJobs();

  log.info({ workerCount: workers.length }, "MailPilot AI workers started");

  const shutdown = async () => {
    log.info("Shutting down workers...");
    await Promise.all(workers.map((w) => w.close()));
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((err) => {
  log.error({ err }, "Worker process failed to start");
  process.exit(1);
});
