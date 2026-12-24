const Event = require('../models/Event');
const Endpoint = require('../models/Endpoint');
const DeliveryAttempt = require('../models/DeliveryAttempt');
const WorkerHeartbeat = require('../models/WorkerHeartbeat');
const Outbox = require('../models/Outbox');
const { getQueueCounts } = require('./queueService');

async function getHourlyEventBuckets(hours = 24) {
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);
  const rows = await Event.aggregate([
    { $match: { createdAt: { $gte: since } } },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' },
          hour: { $hour: '$createdAt' },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1, '_id.hour': 1 } },
  ]);

  const map = new Map();
  for (const r of rows) {
    const key = `${r._id.year}-${r._id.month}-${r._id.day}-${r._id.hour}`;
    map.set(key, r.count);
  }

  const buckets = [];
  const now = new Date();
  for (let i = hours - 1; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 60 * 60 * 1000);
    const key = `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}-${d.getUTCHours()}`;
    buckets.push({
      hour: d.toISOString().slice(11, 16),
      count: map.get(key) || 0,
    });
  }
  return buckets;
}

async function getOverviewStats() {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [statusCounts, workers, endpoints, latestEvents, hourly] = await Promise.all([
    Event.aggregate([
      { $match: { createdAt: { $gte: since24h } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    WorkerHeartbeat.find().sort({ workerId: 1 }),
    Endpoint.find({ isActive: true }).sort({ path: 1 }),
    Event.find().sort({ createdAt: -1 }).limit(8),
    getHourlyEventBuckets(24),
  ]);

  const counts = { queued: 0, retrying: 0, held: 0, delivered: 0, dead: 0 };
  for (const row of statusCounts) {
    counts[row._id] = row.count;
  }

  const ingested = Object.values(counts).reduce((a, b) => a + b, 0);
  const queuedOrRetrying = counts.queued + counts.retrying + counts.held;
  const activeWorkers = workers.filter((w) => Date.now() - new Date(w.lastHeartbeatAt).getTime() < 20000);
  const eventsPerMinute = activeWorkers.reduce((sum, w) => sum + (w.eventsPerMinute || 0), 0);

  return {
    ingested,
    queuedOrRetrying,
    delivered: counts.delivered,
    dead: counts.dead,
    deliveryRate: ingested > 0 ? Number(((counts.delivered / ingested) * 100).toFixed(1)) : 100,
    deadRate: ingested > 0 ? Number(((counts.dead / ingested) * 100).toFixed(1)) : 0,
    workers: {
      online: activeWorkers.length,
      total: workers.length,
      eventsPerMinute,
    },
    endpoints,
    latestEvents,
    hourly,
  };
}

async function getEndpointAnalytics() {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [endpoints, eventStats, latencyStats] = await Promise.all([
    Endpoint.find({ isActive: true }).sort({ path: 1 }),
    Event.aggregate([
      { $match: { createdAt: { $gte: since24h } } },
      {
        $group: {
          _id: { path: '$endpointPath', status: '$status' },
          count: { $sum: 1 },
        },
      },
    ]),
    DeliveryAttempt.aggregate([
      { $match: { createdAt: { $gte: since24h }, status: 'success' } },
      { $sort: { latencyMs: 1 } },
      {
        $group: {
          _id: '$endpointPath',
          latencies: { $push: '$latencyMs' },
        },
      },
    ]),
  ]);

  const byPath = new Map();
  for (const ep of endpoints) {
    byPath.set(ep.path, {
      ...ep.toObject(),
      received: 0,
      delivered: 0,
      queued: 0,
      dead: 0,
      p95LatencyMs: 0,
    });
  }

  for (const row of eventStats) {
    const entry = byPath.get(row._id.path);
    if (!entry) continue;
    entry.received += row.count;
    if (row._id.status === 'delivered') entry.delivered += row.count;
    else if (row._id.status === 'dead') entry.dead += row.count;
    else entry.queued += row.count;
  }

  for (const row of latencyStats) {
    const entry = byPath.get(row._id);
    if (!entry || row.latencies.length === 0) continue;
    const idx = Math.min(row.latencies.length - 1, Math.floor(row.latencies.length * 0.95));
    entry.p95LatencyMs = row.latencies[idx];
  }

  return Array.from(byPath.values());
}

async function getDlqBreakdown() {
  const [deadEvents, byReason, byEndpoint] = await Promise.all([
    Event.find({ status: 'dead' }).sort({ failedAt: -1 }).limit(100),
    DeliveryAttempt.aggregate([
      { $match: { status: 'failed', errorCategory: { $ne: null } } },
      { $group: { _id: '$errorCategory', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Event.aggregate([
      { $match: { status: 'dead' } },
      { $group: { _id: '$endpointPath', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  return {
    totalDead: await Event.countDocuments({ status: 'dead' }),
    events: deadEvents,
    byReason: byReason.map((r) => ({ reason: r._id, count: r.count })),
    byEndpoint: byEndpoint.map((e) => ({ endpoint: e._id, count: e.count })),
  };
}

async function getWorkerAndQueueStats() {
  const [workers, queueCounts, outboxPending, hourly] = await Promise.all([
    WorkerHeartbeat.find().sort({ workerId: 1 }),
    getQueueCounts(),
    Outbox.countDocuments({ status: 'pending' }),
    getHourlyEventBuckets(24),
  ]);

  const enrichedWorkers = workers.map((w) => {
    const isOnline = Date.now() - new Date(w.lastHeartbeatAt).getTime() < 20000;
    return { ...w.toObject(), status: isOnline ? 'online' : 'offline' };
  });

  return {
    workers: enrichedWorkers,
    queue: {
      ...queueCounts,
      outboxPending,
    },
    hourly,
  };
}

module.exports = {
  getHourlyEventBuckets,
  getOverviewStats,
  getEndpointAnalytics,
  getDlqBreakdown,
  getWorkerAndQueueStats,
};
