const mongoose = require('mongoose');

const outboxSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, index: true },
    endpointId: { type: mongoose.Schema.Types.ObjectId, ref: 'Endpoint', required: true },
    status: {
      type: String,
      enum: ['pending', 'published', 'failed'],
      default: 'pending',
      index: true,
    },
    publishAttempts: { type: Number, default: 0 },
    publishedAt: { type: Date, default: null },
    lastError: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Outbox', outboxSchema);
