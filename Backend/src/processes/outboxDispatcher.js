const { connectDB } = require('../config/db');
const env = require('../config/env');
const Outbox = require('../models/Outbox');
const { enqueueDeliveryJob } = require('../services/queueService');

let running = false;

async function dispatchPendingOutbox(batchSize = 50) {
  const pendingRecords = await Outbox.find({ status: 'pending' })
    .sort({ createdAt: 1 })
    .limit(batchSize);

  let publishedCount = 0;
  for (const record of pendingRecords) {
    try {
      await enqueueDeliveryJob(record.eventId);
      record.status = 'published';
      record.publishedAt = new Date();
      record.publishAttempts += 1;
      await record.save();
      publishedCount += 1;
    } catch (err) {
      record.publishAttempts += 1;
      record.lastError = err.message;
      await record.save();
      console.error(`[Outbox] Failed to publish ${record.eventId}:`, err.message);
    }
  }
  return publishedCount;
}

async function startOutboxDispatcher() {
  await connectDB();
  running = true;
  console.log(`[Outbox] Dispatcher polling every ${env.outboxPollIntervalMs}ms`);

  const loop = async () => {
    if (!running) return;
    try {
      await dispatchPendingOutbox();
    } catch (err) {
      console.error('[Outbox] Poll cycle error:', err.message);
    }
    if (running) {
      setTimeout(loop, env.outboxPollIntervalMs);
    }
  };

  loop();
}

function stopOutboxDispatcher() {
  running = false;
}

if (require.main === module) {
  startOutboxDispatcher().catch((err) => {
    console.error('[Outbox] Fatal error:', err);
    process.exit(1);
  });
}

module.exports = { dispatchPendingOutbox, startOutboxDispatcher, stopOutboxDispatcher };
