import { Queue, QueueOptions } from "bullmq";
import { getRedisConnection } from "./connection";
import {
  AnalyticsAggregateJobData,
  BounceProcessJobData,
  EmailSendJobData,
  ImapSyncJobData,
  QUEUE_NAMES,
  ReplyClassifyJobData,
  SequenceSchedulerJobData,
} from "./types";

const defaultOptions: Omit<QueueOptions, "connection"> = {
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: "exponential", delay: 10_000 },
    removeOnComplete: { count: 1000, age: 3600 * 24 },
    removeOnFail: { count: 5000, age: 3600 * 24 * 7 },
  },
};

let queues: {
  emailSend: Queue<EmailSendJobData>;
  sequenceScheduler: Queue<SequenceSchedulerJobData>;
  imapSync: Queue<ImapSyncJobData>;
  replyClassify: Queue<ReplyClassifyJobData>;
  bounceProcess: Queue<BounceProcessJobData>;
  analyticsAggregate: Queue<AnalyticsAggregateJobData>;
} | null = null;

export function getQueues() {
  if (queues) return queues;
  const connection = getRedisConnection();
  queues = {
    emailSend: new Queue(QUEUE_NAMES.EMAIL_SEND, { connection, ...defaultOptions }),
    sequenceScheduler: new Queue(QUEUE_NAMES.SEQUENCE_SCHEDULER, { connection, ...defaultOptions }),
    imapSync: new Queue(QUEUE_NAMES.IMAP_SYNC, { connection, ...defaultOptions }),
    replyClassify: new Queue(QUEUE_NAMES.REPLY_CLASSIFY, { connection, ...defaultOptions }),
    bounceProcess: new Queue(QUEUE_NAMES.BOUNCE_PROCESS, { connection, ...defaultOptions }),
    analyticsAggregate: new Queue(QUEUE_NAMES.ANALYTICS_AGGREGATE, { connection, ...defaultOptions }),
  };
  return queues;
}

export { QUEUE_NAMES };
export type {
  EmailSendJobData,
  SequenceSchedulerJobData,
  ImapSyncJobData,
  ReplyClassifyJobData,
  BounceProcessJobData,
  AnalyticsAggregateJobData,
} from "./types";
