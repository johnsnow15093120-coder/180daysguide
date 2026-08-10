import { randomUUID } from "node:crypto";

/** Generates an RFC 5322 compliant Message-ID for proper client threading (section 29). */
export function generateMessageId(domain: string): string {
  const cleanDomain = domain.replace(/^https?:\/\//, "").replace(/\/$/, "") || "mailpilot.local";
  return `<${randomUUID()}@${cleanDomain}>`;
}

export function domainFromEmail(email: string): string {
  return email.split("@")[1] ?? "mailpilot.local";
}
