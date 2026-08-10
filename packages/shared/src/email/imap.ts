import { ImapFlow } from "imapflow";
import { simpleParser, ParsedMail } from "mailparser";
import { EncryptionType } from "@mailpilot/database";
import { logger } from "../logger";
import { redactSecretFromText } from "../crypto";

const log = logger.child({ module: "email.imap" });

export type ImapConfig = {
  host: string;
  port: number;
  username: string;
  password: string;
  secure: EncryptionType;
};

export type ImapTestResult = {
  success: boolean;
  status: "CONNECTED" | "AUTH_FAILED" | "CONNECTION_FAILED";
  message: string;
};

export type FetchedMessage = {
  uid: number;
  messageId: string;
  inReplyTo?: string;
  references?: string;
  from: string;
  to: string;
  subject: string;
  text?: string;
  html?: string;
  date: Date;
  headers: Record<string, string>;
  attachments: { filename?: string; contentType: string; size: number }[];
};

function buildClient(config: ImapConfig): ImapFlow {
  return new ImapFlow({
    host: config.host,
    port: config.port,
    secure: config.secure === "SSL_TLS",
    auth: { user: config.username, pass: config.password },
    logger: false,
    connectionTimeout: 15_000,
    disableAutoIdle: true,
  });
}

export async function testImapConnection(config: ImapConfig): Promise<ImapTestResult> {
  const client = buildClient(config);
  try {
    await client.connect();
    await client.mailboxOpen("INBOX", { readOnly: true });
    return { success: true, status: "CONNECTED", message: "IMAP connection successful." };
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : String(error);
    const message = redactSecretFromText(rawMessage, config.password);
    log.warn({ err: message, host: config.host }, "IMAP test connection failed");
    const authFailed = /auth|credentials|invalid|login/i.test(message);
    return {
      success: false,
      status: authFailed ? "AUTH_FAILED" : "CONNECTION_FAILED",
      message: authFailed
        ? "IMAP authentication failed. Check the username and password."
        : "Could not connect to the IMAP server. Check the host, port, and encryption settings.",
    };
  } finally {
    await client.logout().catch(() => undefined);
  }
}

/**
 * Fetches messages newer than `sinceUid` from INBOX. Used by the IMAP sync worker to
 * incrementally poll for replies, bounces, and unsubscribe requests.
 */
export async function fetchNewMessages(
  config: ImapConfig,
  sinceUid: number,
  limit = 100,
): Promise<FetchedMessage[]> {
  const client = buildClient(config);
  const results: FetchedMessage[] = [];
  try {
    try {
      await client.connect();
      const lock = await client.getMailboxLock("INBOX");
      try {
        const range = `${sinceUid + 1}:*`;
        for await (const message of client.fetch(
          range,
          { uid: true, envelope: true, source: true },
          { uid: true },
        )) {
          if (results.length >= limit) break;
          if (!message.source) continue;
          const parsed: ParsedMail = await simpleParser(message.source);
          const headers: Record<string, string> = {};
          parsed.headers.forEach((value, key) => {
            headers[key] = typeof value === "string" ? value : JSON.stringify(value);
          });
          results.push({
            uid: message.uid,
            messageId: parsed.messageId || `<generated-${message.uid}@unknown>`,
            inReplyTo: Array.isArray(parsed.inReplyTo) ? parsed.inReplyTo[0] : parsed.inReplyTo,
            references: Array.isArray(parsed.references)
              ? parsed.references.join(" ")
              : parsed.references,
            from: parsed.from?.text ?? "",
            to: Array.isArray(parsed.to)
              ? parsed.to.map((t) => t.text).join(", ")
              : parsed.to?.text ?? "",
            subject: parsed.subject ?? "(no subject)",
            text: parsed.text,
            html: typeof parsed.html === "string" ? parsed.html : undefined,
            date: parsed.date ?? new Date(),
            headers,
            attachments: (parsed.attachments ?? []).map((a) => ({
              filename: a.filename,
              contentType: a.contentType,
              size: a.size,
            })),
          });
        }
      } finally {
        lock.release();
      }
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : String(error);
      throw new Error(redactSecretFromText(rawMessage, config.password));
    }
  } finally {
    await client.logout().catch(() => undefined);
  }
  return results;
}
