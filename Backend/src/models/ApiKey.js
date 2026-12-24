const mongoose = require('mongoose');

const apiKeySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    projectName: { type: String, default: 'default-project', trim: true },
    keyPrefix: { type: String, required: true },
    keyHash: { type: String, required: true, unique: true, index: true },
    scopes: { type: [String], default: ['ingest:write'] },
    rateLimitPerMinute: { type: Number, default: 120 },
    requireHmac: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    rotatedFromId: { type: mongoose.Schema.Types.ObjectId, ref: 'ApiKey', default: null },
    isActive: { type: Boolean, default: true, index: true },
    revokedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    lastUsedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ApiKey', apiKeySchema);
