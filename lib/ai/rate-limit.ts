import IORedis from "ioredis";

const client = new IORedis(
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
  { maxRetriesPerRequest: 1, connectTimeout: 3_000 },
);

const incrementAndSetExpiry = `
  local count = redis.call('INCR', KEYS[1])
  if count == 1 then
    redis.call('EXPIRE', KEYS[1], ARGV[1])
  end
  return count
`;

export async function checkAIRateLimit(userId: string) {
  const bucket = Math.floor(Date.now() / 60_000);
  const count = Number(
    await client.eval(
      incrementAndSetExpiry,
      1,
      `ai:requests:${userId}:${bucket}`,
      60,
    ),
  );
  return {
    allowed: count <= 20,
    retryAfterSeconds: 60 - Math.floor((Date.now() % 60_000) / 1000),
  };
}
