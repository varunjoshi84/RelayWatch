const { getRedisClient } = require('../config/redis');

async function ingestRateLimiter(req, res, next) {
  try {
    const keyId = req.apiKey?._id?.toString() || req.ip || 'anonymous';
    const limit = req.apiKey?.rateLimitPerMinute || 120;
    const minuteBucket = Math.floor(Date.now() / 60000);
    const redisKey = `rw:ingest:rl:${keyId}:${minuteBucket}`;

    const redis = getRedisClient();
    const current = await redis.incr(redisKey);
    if (current === 1) {
      await redis.expire(redisKey, 65);
    }

    const remaining = Math.max(0, limit - current);
    res.setHeader('X-RateLimit-Limit', String(limit));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (current > limit) {
      const retryAfterSec = Math.max(1, Math.ceil((60000 - (Date.now() % 60000)) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: 'Request-level rate limit exceeded for API key',
        retryAfterSeconds: retryAfterSec,
      });
    }

    return next();
  } catch {
    // Fail open if Redis is temporarily unreachable in dev
    return next();
  }
}

module.exports = ingestRateLimiter;
