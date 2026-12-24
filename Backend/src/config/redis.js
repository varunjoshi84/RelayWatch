const Redis = require('ioredis');
const env = require('./env');

let sharedConnection = null;

function createRedisConnection(options = {}) {
  return new Redis(env.redisUrl, {
    maxRetriesPerRequest: null, // Required by BullMQ
    enableReadyCheck: false,
    ...options,
  });
}

function getRedisClient() {
  if (!sharedConnection) {
    sharedConnection = createRedisConnection();
  }
  return sharedConnection;
}

async function closeRedisConnections() {
  if (sharedConnection) {
    await sharedConnection.quit();
    sharedConnection = null;
  }
}

module.exports = { createRedisConnection, getRedisClient, closeRedisConnections };
