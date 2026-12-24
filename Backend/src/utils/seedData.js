const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const ApiKey = require('../models/ApiKey');
const Endpoint = require('../models/Endpoint');
const Event = require('../models/Event');
const DeliveryAttempt = require('../models/DeliveryAttempt');
const WorkerHeartbeat = require('../models/WorkerHeartbeat');
const Settings = require('../models/Settings');
const { hashValue } = require('./crypto');
const { enqueueDeliveryJob, closeQueue } = require('../services/queueService');

async function seedDatabase() {
  await connectDB();

  await Settings.getGlobal();

  const existingAdmin = await User.findOne({ email: 'admin@relaywatch.dev' });
  if (!existingAdmin) {
    await User.create({
      name: 'RelayWatch Admin',
      email: 'admin@relaywatch.dev',
      passwordHash: await bcrypt.hash('relaywatch123', 10),
      role: 'admin',
    });
  }

  const existingDemo = await User.findOne({ email: 'demo@relaywatch.dev' });
  if (!existingDemo) {
    await User.create({
      name: 'Demo Developer',
      email: 'demo@relaywatch.dev',
      passwordHash: await bcrypt.hash('demo12345', 10),
      role: 'developer',
    });
  }

  const demoRawKey = 'rw_live_demo_relaywatch_key_2026';
  const existingKey = await ApiKey.findOne({ keyHash: hashValue(demoRawKey) });
  if (!existingKey) {
    await ApiKey.create({
      name: 'Default Ingestion Key',
      keyPrefix: demoRawKey.slice(0, 14),
      keyHash: hashValue(demoRawKey),
    });
  }

  const endpointCount = await Endpoint.countDocuments();
  if (endpointCount === 0) {
    const now = new Date();
    const endpoints = await Endpoint.insertMany([
      {
        path: '/webhooks/payment',
        targetUrl: 'https://httpbin.org/post',
        secret: 'whsec_payment_demo',
        circuitState: 'closed',
        rateLimitPerMinute: 200,
      },
      {
        path: '/webhooks/order',
        targetUrl: 'https://httpbin.org/status/500',
        secret: 'whsec_order_demo',
        circuitState: 'closed',
        consecutiveFailures: 3,
        lastError: '429 Rate Limited',
        rateLimitPerMinute: 100,
      },
      {
        path: '/webhooks/github',
        targetUrl: 'https://httpbin.org/status/500',
        secret: 'whsec_github_demo',
        circuitState: 'open',
        consecutiveFailures: 5,
        circuitOpenedAt: new Date(now.getTime() - 15 * 1000),
        lastError: '500 Server Error',
        rateLimitPerMinute: 100,
      },
      {
        path: '/webhooks/user',
        targetUrl: 'https://httpbin.org/post',
        secret: 'whsec_user_demo',
        circuitState: 'closed',
        rateLimitPerMinute: 150,
      },
    ]);

    const byPath = Object.fromEntries(endpoints.map((e) => [e.path, e]));

    const sampleEvents = [
      {
        eventId: 'evt_9f4b2e7a',
        idempotencyKey: 'idem_9f4b2e7a',
        type: 'payment.success',
        endpointId: byPath['/webhooks/payment']._id,
        endpointPath: '/webhooks/payment',
        payload: { amount: 4900, currency: 'USD', orderId: 'ord_912' },
        status: 'delivered',
        attempts: 1,
        maxAttempts: 5,
        lastStatusCode: 200,
        deliveredAt: new Date(now.getTime() - 120000),
        createdAt: new Date(now.getTime() - 125000),
      },
      {
        eventId: 'evt_7a2b9c11',
        idempotencyKey: 'idem_7a2b9c11',
        type: 'order.created',
        endpointId: byPath['/webhooks/order']._id,
        endpointPath: '/webhooks/order',
        payload: { orderId: 'ord_884', total: 129.99 },
        status: 'retrying',
        attempts: 2,
        maxAttempts: 5,
        lastStatusCode: 429,
        lastError: '429 Rate Limited',
        createdAt: new Date(now.getTime() - 180000),
      },
      {
        eventId: 'evt_5d1e3f90',
        idempotencyKey: 'idem_5d1e3f90',
        type: 'deployment',
        endpointId: byPath['/webhooks/github']._id,
        endpointPath: '/webhooks/github',
        payload: { repo: 'relaywatch/core', sha: 'a1b2c3d', env: 'production' },
        status: 'held',
        attempts: 2,
        maxAttempts: 5,
        lastStatusCode: 500,
        lastError: '500 Internal Server Error',
        createdAt: new Date(now.getTime() - 240000),
      },
      {
        eventId: 'evt_c9f8a741',
        idempotencyKey: 'idem_c9f8a741',
        type: 'payment.success',
        endpointId: byPath['/webhooks/payment']._id,
        endpointPath: '/webhooks/payment',
        payload: { amount: 1900, currency: 'USD', orderId: 'ord_771' },
        status: 'delivered',
        attempts: 1,
        maxAttempts: 5,
        lastStatusCode: 200,
        deliveredAt: new Date(now.getTime() - 360000),
        createdAt: new Date(now.getTime() - 365000),
      },
      {
        eventId: 'evt_f2d4b9e0',
        idempotencyKey: 'idem_f2d4b9e0',
        type: 'order.updated',
        endpointId: byPath['/webhooks/order']._id,
        endpointPath: '/webhooks/order',
        payload: { orderId: 'ord_601', state: 'shipped' },
        status: 'delivered',
        attempts: 3,
        maxAttempts: 5,
        lastStatusCode: 200,
        deliveredAt: new Date(now.getTime() - 480000),
        createdAt: new Date(now.getTime() - 500000),
      },
      {
        eventId: 'evt_1c7e5a02',
        idempotencyKey: 'idem_1c7e5a02',
        type: 'order.paid',
        endpointId: byPath['/webhooks/order']._id,
        endpointPath: '/webhooks/order',
        payload: { orderId: 'ord_502', paid: true },
        status: 'dead',
        attempts: 5,
        maxAttempts: 5,
        lastError: 'Timeout after 10 s',
        failedAt: new Date(now.getTime() - 900000),
        createdAt: new Date(now.getTime() - 1200000),
      },
      {
        eventId: 'evt_88ab01fd',
        idempotencyKey: 'idem_88ab01fd',
        type: 'deployment',
        endpointId: byPath['/webhooks/github']._id,
        endpointPath: '/webhooks/github',
        payload: { repo: 'relaywatch/ui', env: 'staging' },
        status: 'dead',
        attempts: 5,
        maxAttempts: 5,
        lastStatusCode: 500,
        lastError: '500 Server Error',
        failedAt: new Date(now.getTime() - 1800000),
        createdAt: new Date(now.getTime() - 2100000),
      },
      {
        eventId: 'evt_2b6f7a18',
        idempotencyKey: 'idem_2b6f7a18',
        type: 'user.updated',
        endpointId: byPath['/webhooks/user']._id,
        endpointPath: '/webhooks/user',
        payload: { userId: 'usr_104', plan: 'pro' },
        status: 'dead',
        attempts: 5,
        maxAttempts: 5,
        lastStatusCode: 410,
        lastError: '410 Gone',
        failedAt: new Date(now.getTime() - 3600000),
        createdAt: new Date(now.getTime() - 4000000),
      },
    ];

    await Event.insertMany(sampleEvents);

    // Enqueue BullMQ delayed jobs for seeded retrying/held events so Redis queue stays in sync
    await enqueueDeliveryJob('evt_7a2b9c11', 15000);
    await enqueueDeliveryJob('evt_5d1e3f90', 45000);

    await DeliveryAttempt.insertMany([
      {
        eventId: 'evt_9f4b2e7a',
        endpointId: byPath['/webhooks/payment']._id,
        endpointPath: '/webhooks/payment',
        attemptNumber: 1,
        status: 'success',
        statusCode: 200,
        latencyMs: 312,
        workerId: 'worker-1',
      },
      {
        eventId: 'evt_c9f8a741',
        endpointId: byPath['/webhooks/payment']._id,
        endpointPath: '/webhooks/payment',
        attemptNumber: 1,
        status: 'success',
        statusCode: 200,
        latencyMs: 412,
        workerId: 'worker-2',
      },
      {
        eventId: 'evt_f2d4b9e0',
        endpointId: byPath['/webhooks/order']._id,
        endpointPath: '/webhooks/order',
        attemptNumber: 3,
        status: 'success',
        statusCode: 200,
        latencyMs: 1900,
        workerId: 'worker-1',
      },
      {
        eventId: 'evt_1c7e5a02',
        endpointId: byPath['/webhooks/order']._id,
        endpointPath: '/webhooks/order',
        attemptNumber: 5,
        status: 'failed',
        latencyMs: 10002,
        errorMessage: 'Timeout after 10 s',
        errorCategory: 'Timeout',
        workerId: 'worker-3',
      },
      {
        eventId: 'evt_88ab01fd',
        endpointId: byPath['/webhooks/github']._id,
        endpointPath: '/webhooks/github',
        attemptNumber: 5,
        status: 'failed',
        statusCode: 500,
        latencyMs: 3200,
        errorMessage: '500 Server Error',
        errorCategory: '500 Server Error',
        workerId: 'worker-2',
      },
      {
        eventId: 'evt_2b6f7a18',
        endpointId: byPath['/webhooks/user']._id,
        endpointPath: '/webhooks/user',
        attemptNumber: 5,
        status: 'failed',
        statusCode: 410,
        latencyMs: 290,
        errorMessage: '410 Gone',
        errorCategory: 'Other',
        workerId: 'worker-1',
      },
    ]);
  }

  const workerCount = await WorkerHeartbeat.countDocuments();
  if (workerCount === 0) {
    await WorkerHeartbeat.insertMany([
      { workerId: 'worker-1', status: 'online', concurrency: 10, eventsPerMinute: 15, jobsFinished24h: 19480 },
      { workerId: 'worker-2', status: 'online', concurrency: 10, eventsPerMinute: 14, jobsFinished24h: 19010 },
      { workerId: 'worker-3', status: 'online', concurrency: 10, eventsPerMinute: 13, jobsFinished24h: 18827 },
    ]);
  }

  console.log('[Seed] Database seeded successfully.');
  console.log('[Seed] Demo Admin: admin@relaywatch.dev / relaywatch123');
  console.log(`[Seed] Demo API Key: ${demoRawKey}`);
}

if (require.main === module) {
  seedDatabase()
    .then(() => closeQueue())
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed] Error:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
