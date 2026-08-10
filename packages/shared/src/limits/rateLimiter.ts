import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@mailpilot/database";

export type CapacityCheckResult = {
  allowed: boolean;
  reason?: "HOURLY_LIMIT_REACHED" | "DAILY_LIMIT_REACHED";
  dailyCount?: number;
  hourlyCount?: number;
};

async function ensureCounterRow(
  db: PrismaClient,
  mailboxId: string,
  periodType: "DAY" | "HOUR",
  periodKey: string,
) {
  await db.$executeRaw`
    INSERT INTO "MailboxCounter" (id, "mailboxId", "periodType", "periodKey", count, "updatedAt")
    VALUES (${randomUUID()}, ${mailboxId}, ${periodType}, ${periodKey}, 0, now())
    ON CONFLICT ("mailboxId", "periodType", "periodKey") DO NOTHING
  `;
}

/**
 * Atomically reserves one unit of sending capacity for a mailbox, enforcing hourly and
 * daily limits under concurrent workers. Uses a conditional row-level UPDATE (`count < limit`)
 * rather than read-then-write, so two workers racing on the same mailbox can never both
 * succeed past the configured limit — Postgres serializes the competing UPDATEs.
 *
 * On success, capacity is already consumed. Callers that ultimately don't send (e.g. the
 * message was suppressed after reservation) should call `releaseMailboxCapacity`.
 */
export async function tryReserveMailboxCapacity(
  db: PrismaClient,
  mailboxId: string,
  dailyLimit: number,
  hourlyLimit: number,
  now: Date = new Date(),
): Promise<CapacityCheckResult> {
  const dayKey = now.toISOString().slice(0, 10);
  const hourKey = now.toISOString().slice(0, 13);

  await ensureCounterRow(db, mailboxId, "DAY", dayKey);
  await ensureCounterRow(db, mailboxId, "HOUR", hourKey);

  const hourlyRows = await db.$queryRaw<{ count: number }[]>`
    UPDATE "MailboxCounter" SET count = count + 1, "updatedAt" = now()
    WHERE "mailboxId" = ${mailboxId} AND "periodType" = 'HOUR' AND "periodKey" = ${hourKey} AND count < ${hourlyLimit}
    RETURNING count
  `;
  if (hourlyRows.length === 0) {
    return { allowed: false, reason: "HOURLY_LIMIT_REACHED" };
  }

  const dailyRows = await db.$queryRaw<{ count: number }[]>`
    UPDATE "MailboxCounter" SET count = count + 1, "updatedAt" = now()
    WHERE "mailboxId" = ${mailboxId} AND "periodType" = 'DAY' AND "periodKey" = ${dayKey} AND count < ${dailyLimit}
    RETURNING count
  `;
  if (dailyRows.length === 0) {
    await db.$executeRaw`
      UPDATE "MailboxCounter" SET count = count - 1, "updatedAt" = now()
      WHERE "mailboxId" = ${mailboxId} AND "periodType" = 'HOUR' AND "periodKey" = ${hourKey}
    `;
    return { allowed: false, reason: "DAILY_LIMIT_REACHED" };
  }

  return { allowed: true, dailyCount: dailyRows[0].count, hourlyCount: hourlyRows[0].count };
}

export async function releaseMailboxCapacity(db: PrismaClient, mailboxId: string, now: Date = new Date()) {
  const dayKey = now.toISOString().slice(0, 10);
  const hourKey = now.toISOString().slice(0, 13);
  await db.$executeRaw`
    UPDATE "MailboxCounter" SET count = GREATEST(count - 1, 0), "updatedAt" = now()
    WHERE "mailboxId" = ${mailboxId} AND "periodType" = 'HOUR' AND "periodKey" = ${hourKey}
  `;
  await db.$executeRaw`
    UPDATE "MailboxCounter" SET count = GREATEST(count - 1, 0), "updatedAt" = now()
    WHERE "mailboxId" = ${mailboxId} AND "periodType" = 'DAY' AND "periodKey" = ${dayKey}
  `;
}

export async function getMailboxUsage(db: PrismaClient, mailboxId: string, now: Date = new Date()) {
  const dayKey = now.toISOString().slice(0, 10);
  const hourKey = now.toISOString().slice(0, 13);
  const [daily, hourly] = await Promise.all([
    db.mailboxCounter.findUnique({
      where: { mailboxId_periodType_periodKey: { mailboxId, periodType: "DAY", periodKey: dayKey } },
    }),
    db.mailboxCounter.findUnique({
      where: { mailboxId_periodType_periodKey: { mailboxId, periodType: "HOUR", periodKey: hourKey } },
    }),
  ]);
  return { dailyCount: daily?.count ?? 0, hourlyCount: hourly?.count ?? 0 };
}
