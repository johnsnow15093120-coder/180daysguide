import { getZonedParts, parseHHMM, zonedTimeToUtc } from "./timezone";

export type SendingWindowConfig = {
  timezone: string;
  windowStart: string; // "HH:MM"
  windowEnd: string; // "HH:MM"
  sendingDays: number[]; // 0=Sun..6=Sat
  minDelaySeconds: number;
  maxDelaySeconds: number;
};

export function isWithinSendingWindow(date: Date, config: SendingWindowConfig): boolean {
  const parts = getZonedParts(date, config.timezone);
  if (!config.sendingDays.includes(parts.weekday)) return false;
  const start = parseHHMM(config.windowStart);
  const end = parseHHMM(config.windowEnd);
  const minutesOfDay = parts.hour * 60 + parts.minute;
  const startMinutes = start.hour * 60 + start.minute;
  const endMinutes = end.hour * 60 + end.minute;
  return minutesOfDay >= startMinutes && minutesOfDay < endMinutes;
}

function randomInt(min: number, max: number): number {
  if (max <= min) return min;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Finds the next valid send instant at or after `earliest` that falls inside the
 * mailbox's configured sending window/days, with a small randomized jitter applied
 * to avoid unnatural, perfectly-spaced bursts. This is responsible rate spreading
 * only — it does not attempt to evade spam filters or provider limits.
 */
export function nextSendWithinWindow(earliest: Date, config: SendingWindowConfig): Date {
  const start = parseHHMM(config.windowStart);
  const end = parseHHMM(config.windowEnd);
  const startMinutes = start.hour * 60 + start.minute;
  const endMinutes = end.hour * 60 + end.minute;

  let cursor = new Date(earliest);

  for (let attempt = 0; attempt < 21; attempt++) {
    const parts = getZonedParts(cursor, config.timezone);
    const minutesOfDay = parts.hour * 60 + parts.minute;
    const dayOk = config.sendingDays.includes(parts.weekday);

    if (dayOk && minutesOfDay >= startMinutes && minutesOfDay < endMinutes) {
      const jitterSeconds = randomInt(config.minDelaySeconds, Math.max(config.minDelaySeconds, config.maxDelaySeconds));
      const withJitter = new Date(cursor.getTime() + jitterSeconds * 1000);
      const jitterParts = getZonedParts(withJitter, config.timezone);
      const jitterMinutes = jitterParts.hour * 60 + jitterParts.minute;
      const stillSameDay =
        jitterParts.year === parts.year && jitterParts.month === parts.month && jitterParts.day === parts.day;
      if (stillSameDay && jitterMinutes < endMinutes) {
        return withJitter;
      }
      return cursor;
    }

    if (dayOk && minutesOfDay < startMinutes) {
      cursor = zonedTimeToUtc(parts.year, parts.month, parts.day, start.hour, start.minute, config.timezone);
      continue;
    }

    // Past the window or not a sending day — advance to next day's window start.
    const nextDay = new Date(cursor.getTime() + 24 * 3600 * 1000);
    const nextParts = getZonedParts(nextDay, config.timezone);
    cursor = zonedTimeToUtc(
      nextParts.year,
      nextParts.month,
      nextParts.day,
      start.hour,
      start.minute,
      config.timezone,
    );
  }

  return cursor;
}
