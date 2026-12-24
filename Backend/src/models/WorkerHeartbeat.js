const mongoose = require('mongoose');

const workerHeartbeatSchema = new mongoose.Schema(
  {
    workerId: { type: String, required: true, unique: true, index: true },
    status: { type: String, enum: ['online', 'offline'], default: 'online' },
    concurrency: { type: Number, default: 10 },
    eventsPerMinute: { type: Number, default: 0 },
    jobsFinished24h: { type: Number, default: 0 },
    lastHeartbeatAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('WorkerHeartbeat', workerHeartbeatSchema);
