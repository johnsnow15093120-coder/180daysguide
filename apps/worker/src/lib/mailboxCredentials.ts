import { decryptSecret } from "@mailpilot/shared";
import type { Mailbox } from "@mailpilot/database";
import { getEnv } from "@mailpilot/shared";

export function getSmtpConfig(mailbox: Mailbox) {
  const env = getEnv();
  return {
    host: mailbox.smtpHost,
    port: mailbox.smtpPort,
    username: mailbox.smtpUsername,
    password: decryptSecret(mailbox.smtpPasswordEncrypted, env.ENCRYPTION_KEY),
    secure: mailbox.smtpSecure,
  };
}

export function getImapConfig(mailbox: Mailbox) {
  const env = getEnv();
  return {
    host: mailbox.imapHost,
    port: mailbox.imapPort,
    username: mailbox.imapUsername,
    password: decryptSecret(mailbox.imapPasswordEncrypted, env.ENCRYPTION_KEY),
    secure: mailbox.imapSecure,
  };
}
