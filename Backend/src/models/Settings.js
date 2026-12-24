const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'global', unique: true },
    maxAttempts: { type: Number, default: 5, min: 1, max: 20 },
    firstRetryDelaySeconds: { type: Number, default: 2, min: 1, max: 3600 },
    rateLimitPerMinute: { type: Number, default: 100, min: 1, max: 100000 },
    failuresBeforeCircuitOpens: { type: Number, default: 5, min: 1, max: 100 },
    circuitCooldownSeconds: { type: Number, default: 60, min: 5, max: 3600 },
  },
  { timestamps: true }
);

settingsSchema.statics.getGlobal = async function () {
  let doc = await this.findOne({ key: 'global' });
  if (!doc) {
    doc = await this.create({ key: 'global' });
  }
  return doc;
};

module.exports = mongoose.model('Settings', settingsSchema);
