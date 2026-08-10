import pino from "pino";

const REDACT_PATHS = [
  "smtpPassword",
  "imapPassword",
  "smtpPasswordEncrypted",
  "imapPasswordEncrypted",
  "password",
  "apiKey",
  "ANTHROPIC_API_KEY",
  "sessionToken",
  "token",
  "*.smtpPassword",
  "*.imapPassword",
  "*.password",
  "*.apiKey",
  "*.sessionToken",
  "*.token",
  "req.headers.cookie",
  "req.headers.authorization",
];

export const logger = pino({
  level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "production" ? "info" : "debug"),
  redact: {
    paths: REDACT_PATHS,
    censor: "[REDACTED]",
  },
  base: { service: process.env.SERVICE_NAME ?? "mailpilot" },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export type LogContext = {
  workspaceId?: string;
  userId?: string;
  operation?: string;
  mailboxId?: string;
  campaignId?: string;
  leadId?: string;
  status?: string;
  [key: string]: unknown;
};

export function childLogger(context: LogContext) {
  return logger.child(context);
}
