import type { Mailbox } from "@mailpilot/database";

/** Never expose stored credentials in API responses (section 5). */
export function serializeMailbox(mailbox: Mailbox) {
  const { smtpPasswordEncrypted, imapPasswordEncrypted, ...safe } = mailbox;
  return safe;
}
