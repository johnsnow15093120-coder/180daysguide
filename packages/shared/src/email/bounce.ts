export type BounceDetectionResult = {
  isBounce: boolean;
  bounceType?: "HARD" | "SOFT" | "UNKNOWN";
  reason?: string;
};

const HARD_BOUNCE_PATTERNS = [
  /mailbox unavailable/i,
  /user unknown/i,
  /no such user/i,
  /does not exist/i,
  /address rejected/i,
  /recipient rejected/i,
  /550/,
  /invalid recipient/i,
];

const SOFT_BOUNCE_PATTERNS = [
  /mailbox full/i,
  /quota exceeded/i,
  /try again later/i,
  /temporarily deferred/i,
  /4\d\d\s/,
];

/** Heuristic bounce detection from a DSN/bounce-style message body and sender. */
export function detectBounce(params: {
  from: string;
  subject: string;
  bodyText?: string;
}): BounceDetectionResult {
  const isBounceSender = /mailer-daemon|postmaster|mail delivery/i.test(params.from);
  const isBounceSubject = /delivery status|undeliverable|delivery failed|returned mail|failure notice/i.test(
    params.subject,
  );
  if (!isBounceSender && !isBounceSubject) {
    return { isBounce: false };
  }
  const body = params.bodyText ?? "";
  if (HARD_BOUNCE_PATTERNS.some((p) => p.test(body) || p.test(params.subject))) {
    return { isBounce: true, bounceType: "HARD", reason: "Permanent delivery failure detected." };
  }
  if (SOFT_BOUNCE_PATTERNS.some((p) => p.test(body))) {
    return { isBounce: true, bounceType: "SOFT", reason: "Temporary delivery failure detected." };
  }
  return { isBounce: true, bounceType: "UNKNOWN", reason: "Bounce-like message could not be classified." };
}

const UNSUBSCRIBE_PATTERNS = [
  /unsubscribe/i,
  /remove me from/i,
  /stop emailing/i,
  /take me off/i,
  /opt(?:\s|-)?out/i,
];

export function detectUnsubscribeRequest(bodyText: string): boolean {
  return UNSUBSCRIBE_PATTERNS.some((p) => p.test(bodyText));
}

const OUT_OF_OFFICE_PATTERNS = [
  /out of (the )?office/i,
  /automatic reply/i,
  /auto-reply/i,
  /on vacation/i,
  /currently away/i,
];

export function detectOutOfOffice(subject: string, bodyText?: string): boolean {
  return OUT_OF_OFFICE_PATTERNS.some((p) => p.test(subject) || (bodyText ? p.test(bodyText) : false));
}
