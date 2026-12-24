const { createRedisConnection } = require('../config/redis');

const CHANNEL = 'relaywatch:realtime';

let publisher = null;

function getPublisher() {
  if (!publisher) {
    publisher = createRedisConnection();
  }
  return publisher;
}

async function publishRealtimeEvent(type, payload) {
  try {
    const pub = getPublisher();
    await pub.publish(CHANNEL, JSON.stringify({ type, payload, timestamp: Date.now() }));
  } catch (err) {
    console.error('[EventBus] Publish failed:', err.message);
  }
}

module.exports = { CHANNEL, publishRealtimeEvent };
