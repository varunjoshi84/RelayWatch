const mongoose = require('mongoose');

const endpointSchema = new mongoose.Schema(
  {
    path: { type: String, required: true, unique: true, trim: true }, // e.g. /webhooks/payment
    targetUrl: { type: String, required: true, trim: true },
    secret: { type: String, required: true },
    description: { type: String, default: '' },
    rateLimitPerMinute: { type: Number, default: 100 },
    circuitState: {
      type: String,
      enum: ['closed', 'open', 'half-open'],
      default: 'closed',
      index: true,
    },
    consecutiveFailures: { type: Number, default: 0 },
    circuitOpenedAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Endpoint', endpointSchema);
