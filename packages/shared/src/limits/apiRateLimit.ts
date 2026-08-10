import { getRedisConnection } from "../queue/connection";

export type RateLimitResult = { allowed: boolean; remaining: number; resetSeconds: number };

/** Simple fixed-window rate limiter backed by Redis (e.g. login attempts, API abuse). */
export async function checkRateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const redis = getRedisConnection();
  const redisKey = `ratelimit:${key}`;
  const count = await redis.incr(redisKey);
  if (count === 1) {
    await redis.expire(redisKey, windowSeconds);
  }
  const ttl = await redis.ttl(redisKey);
  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    resetSeconds: ttl > 0 ? ttl : windowSeconds,
  };
}
