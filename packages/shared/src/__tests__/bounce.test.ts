import { describe, expect, it } from "vitest";
import { detectBounce, detectUnsubscribeRequest, detectOutOfOffice } from "../email/bounce";

describe("detectBounce", () => {
  it("classifies a hard bounce from mailer-daemon", () => {
    const result = detectBounce({
      from: "Mail Delivery Subsystem <mailer-daemon@example.com>",
      subject: "Undeliverable: Quick question",
      bodyText: "550 5.1.1 The email account that you tried to reach does not exist.",
    });
    expect(result.isBounce).toBe(true);
    expect(result.bounceType).toBe("HARD");
  });

  it("classifies a soft bounce", () => {
    const result = detectBounce({
      from: "postmaster@example.com",
      subject: "Delivery Status Notification (Failure)",
      bodyText: "450 4.2.2 mailbox full, try again later",
    });
    expect(result.isBounce).toBe(true);
    expect(result.bounceType).toBe("SOFT");
  });

  it("does not classify a normal reply as a bounce", () => {
    const result = detectBounce({ from: "sarah@acme.com", subject: "Re: Quick question", bodyText: "Sounds great, let's talk." });
    expect(result.isBounce).toBe(false);
  });
});

describe("detectUnsubscribeRequest", () => {
  it("detects common unsubscribe phrasing", () => {
    expect(detectUnsubscribeRequest("Please unsubscribe me from this list")).toBe(true);
    expect(detectUnsubscribeRequest("Take me off your list please")).toBe(true);
    expect(detectUnsubscribeRequest("Sounds interesting, tell me more")).toBe(false);
  });
});

describe("detectOutOfOffice", () => {
  it("detects auto-reply subjects", () => {
    expect(detectOutOfOffice("Automatic reply: Out of Office")).toBe(true);
    expect(detectOutOfOffice("Re: Quick question")).toBe(false);
  });
});
