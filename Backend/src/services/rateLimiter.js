const { getRedisClient } = require('../config/redis');

async function checkEndpointRateLimit(endpointId, limitPerMinute) {
  const redis = getRedisClient();
  const minuteBucket = Math.floor(Date.now() / 60000);
  const key = `rw:ratelimit:${endpointId}:${minuteBucket}`;

  const current = await redis.incr(key);
  if (current === 1) {
    await redis.expire(key, 65);
  }

  if (current > limitPerMinute) {
    const msIntoMinute = Date.now() % 60000;
    const retryAfterMs = Math.max(1000, 60000 - msIntoMinute);
    return { allowed: false, current, limit: limitPerMinute, retryAfterMs };
  }

  return { allowed: true, current, limit: limitPerMinute };
}

module.exports = { checkEndpointRateLimit };
