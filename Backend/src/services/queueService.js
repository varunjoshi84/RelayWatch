const { Queue } = require('bullmq');
const { createRedisConnection } = require('../config/redis');

const QUEUE_NAME = 'webhook-deliveries';

let deliveryQueue = null;

function getDeliveryQueue() {
  if (!deliveryQueue) {
    deliveryQueue = new Queue(QUEUE_NAME, {
      connection: createRedisConnection(),
      defaultJobOptions: {
        removeOnComplete: 500,
        removeOnFail: 1000,
      },
    });
  }
  return deliveryQueue;
}

async function enqueueDeliveryJob(eventId, delayMs = 0) {
  const queue = getDeliveryQueue();
  return queue.add(
    'deliver',
    { eventId },
    {
      delay: delayMs,
      jobId: `${eventId}:${Date.now()}`,
    }
  );
}

async function getQueueCounts() {
  const queue = getDeliveryQueue();
  const counts = await queue.getJobCounts('waiting', 'delayed', 'active', 'failed', 'completed');
  return {
    waiting: counts.waiting || 0,
    delayed: counts.delayed || 0,
    active: counts.active || 0,
    failed: counts.failed || 0,
    completed: counts.completed || 0,
  };
}

async function closeQueue() {
  if (deliveryQueue) {
    await deliveryQueue.close();
    deliveryQueue = null;
  }
}

module.exports = {
  QUEUE_NAME,
  getDeliveryQueue,
  enqueueDeliveryJob,
  getQueueCounts,
  closeQueue,
};
