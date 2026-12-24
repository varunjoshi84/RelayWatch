require('dotenv').config();

module.exports = {
  port: parseInt(process.env.PORT || '5001', 10),
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/relaywatch',
  redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
  jwtSecret: process.env.JWT_SECRET || 'relaywatch-dev-jwt-secret-change-in-prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  refreshTokenTtlDays: parseInt(process.env.REFRESH_TOKEN_TTL_DAYS || '7', 10),
  hmacMaxSkewSeconds: parseInt(process.env.HMAC_MAX_SKEW_SECONDS || '300', 10),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  workerConcurrency: parseInt(process.env.WORKER_CONCURRENCY || '10', 10),
  outboxPollIntervalMs: parseInt(process.env.OUTBOX_POLL_MS || '1000', 10),
  heartbeatIntervalMs: parseInt(process.env.HEARTBEAT_MS || '5000', 10),
  deliveryTimeoutMs: parseInt(process.env.DELIVERY_TIMEOUT_MS || '10000', 10),
};
