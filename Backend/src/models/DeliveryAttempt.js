const mongoose = require('mongoose');

const deliveryAttemptSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, index: true },
    endpointId: { type: mongoose.Schema.Types.ObjectId, ref: 'Endpoint', required: true },
    endpointPath: { type: String, required: true },
    attemptNumber: { type: Number, required: true },
    status: { type: String, enum: ['success', 'failed', 'held'], required: true },
    statusCode: { type: Number, default: null },
    latencyMs: { type: Number, default: 0 },
    errorMessage: { type: String, default: null },
    errorCategory: {
      type: String,
      enum: ['500 Server Error', 'Timeout', '429 Rate Limited', 'Other', null],
      default: null,
    },
    workerId: { type: String, default: 'worker-1' },
  },
  { timestamps: true }
);

deliveryAttemptSchema.index({ endpointPath: 1, createdAt: -1 });

module.exports = mongoose.model('DeliveryAttempt', deliveryAttemptSchema);
