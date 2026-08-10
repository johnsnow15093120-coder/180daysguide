export const QUEUE_NAMES = {
  EMAIL_SEND: "email-send",
  SEQUENCE_SCHEDULER: "sequence-scheduler",
  IMAP_SYNC: "imap-sync",
  REPLY_CLASSIFY: "reply-classify",
  BOUNCE_PROCESS: "bounce-process",
  ANALYTICS_AGGREGATE: "analytics-aggregate",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export type EmailSendJobData = {
  emailMessageId: string;
  idempotencyKey: string;
};

export type SequenceSchedulerJobData = {
  campaignId?: string; // omit to sweep all active campaigns
};

export type ImapSyncJobData = {
  mailboxId: string;
};

export type ReplyClassifyJobData = {
  emailMessageId: string;
};

export type BounceProcessJobData = {
  emailMessageId: string;
};

export type AnalyticsAggregateJobData = {
  workspaceId?: string; // omit to aggregate all workspaces
};
