import { describe, expect, it } from "vitest";
import { isWithinSendingWindow, nextSendWithinWindow } from "../limits/sendingWindow";

const config = {
  timezone: "UTC",
  windowStart: "09:00",
  windowEnd: "17:00",
  sendingDays: [1, 2, 3, 4, 5], // Mon-Fri
  minDelaySeconds: 1,
  maxDelaySeconds: 5,
};

describe("isWithinSendingWindow", () => {
  it("returns true inside the window on a sending day", () => {
    const wednesdayNoon = new Date("2026-08-12T12:00:00Z"); // Wednesday
    expect(isWithinSendingWindow(wednesdayNoon, config)).toBe(true);
  });

  it("returns false outside the window", () => {
    const wednesdayNight = new Date("2026-08-12T22:00:00Z");
    expect(isWithinSendingWindow(wednesdayNight, config)).toBe(false);
  });

  it("returns false on a non-sending day (Sunday)", () => {
    const sundayNoon = new Date("2026-08-16T12:00:00Z");
    expect(isWithinSendingWindow(sundayNoon, config)).toBe(false);
  });
});

describe("nextSendWithinWindow", () => {
  it("keeps a time that already falls inside the window (plus small jitter)", () => {
    const wednesdayMorning = new Date("2026-08-12T10:00:00Z");
    const next = nextSendWithinWindow(wednesdayMorning, config);
    expect(isWithinSendingWindow(next, config)).toBe(true);
    expect(next.getTime()).toBeGreaterThanOrEqual(wednesdayMorning.getTime());
  });

  it("pushes a time outside the window to the next valid window", () => {
    const wednesdayNight = new Date("2026-08-12T22:00:00Z");
    const next = nextSendWithinWindow(wednesdayNight, config);
    expect(isWithinSendingWindow(next, config)).toBe(true);
    expect(next.getTime()).toBeGreaterThan(wednesdayNight.getTime());
  });

  it("skips weekends to the following Monday", () => {
    const saturdayMorning = new Date("2026-08-15T10:00:00Z"); // Saturday
    const next = nextSendWithinWindow(saturdayMorning, config);
    expect(isWithinSendingWindow(next, config)).toBe(true);
    expect(next.getUTCDay()).toBe(1); // Monday
  });
});
