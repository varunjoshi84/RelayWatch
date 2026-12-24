const { Worker } = require('bullmq');
const { connectDB } = require('../config/db');
const { createRedisConnection } = require('../config/redis');
const env = require('../config/env');
const WorkerHeartbeat = require('../models/WorkerHeartbeat');
const DeliveryAttempt = require('../models/DeliveryAttempt');
const { QUEUE_NAME } = require('../services/queueService');
const { processDeliveryJob } = require('../services/deliveryService');

async function updateHeartbeat(workerId, concurrency) {
  const since1m = new Date(Date.now() - 60 * 1000);
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [eventsPerMinute, jobsFinished24h] = await Promise.all([
    DeliveryAttempt.countDocuments({ workerId, createdAt: { $gte: since1m } }),
    DeliveryAttempt.countDocuments({ workerId, status: 'success', createdAt: { $gte: since24h } }),
  ]);

  await WorkerHeartbeat.findOneAndUpdate(
    { workerId },
    {
      workerId,
      status: 'online',
      concurrency,
      eventsPerMinute,
      jobsFinished24h,
      lastHeartbeatAt: new Date(),
    },
    { upsert: true, new: true }
  );
}

async function startWorker(workerId = process.env.WORKER_ID || `worker-${process.pid}`) {
  await connectDB();

  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      return processDeliveryJob(job.data.eventId, workerId);
    },
    {
      connection: createRedisConnection(),
      concurrency: env.workerConcurrency,
    }
  );

  worker.on('failed', (job, err) => {
    console.error(`[Worker:${workerId}] Job ${job?.id} failed:`, err.message);
  });

  await updateHeartbeat(workerId, env.workerConcurrency);
  const timer = setInterval(() => {
    updateHeartbeat(workerId, env.workerConcurrency).catch((err) =>
      console.error(`[Worker:${workerId}] Heartbeat error:`, err.message)
    );
  }, env.heartbeatIntervalMs);

  console.log(`[Worker:${workerId}] Listening with concurrency ${env.workerConcurrency}`);

  return {
    worker,
    stop: async () => {
      clearInterval(timer);
      await worker.close();
    },
  };
}

if (require.main === module) {
  startWorker().catch((err) => {
    console.error('[Worker] Fatal error:', err);
    process.exit(1);
  });
}

module.exports = { startWorker };
