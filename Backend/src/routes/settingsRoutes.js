const express = require('express');
const Settings = require('../models/Settings');
const { buildRetrySchedule } = require('../services/retryPolicy');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const settings = await Settings.getGlobal();
    const retrySchedule = buildRetrySchedule(
      settings.maxAttempts,
      settings.firstRetryDelaySeconds
    );
    return res.json({ settings, retrySchedule });
  } catch (err) {
    return next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const allowed = [
      'maxAttempts',
      'firstRetryDelaySeconds',
      'rateLimitPerMinute',
      'failuresBeforeCircuitOpens',
      'circuitCooldownSeconds',
    ];

    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = Number(req.body[key]);
      }
    }

    const settings = await Settings.findOneAndUpdate(
      { key: 'global' },
      { $set: updates },
      { new: true, upsert: true, runValidators: true }
    );

    const retrySchedule = buildRetrySchedule(
      settings.maxAttempts,
      settings.firstRetryDelaySeconds
    );
    return res.json({ settings, retrySchedule });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
