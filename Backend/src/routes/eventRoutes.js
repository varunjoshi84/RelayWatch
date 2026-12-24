const express = require('express');
const Event = require('../models/Event');
const DeliveryAttempt = require('../models/DeliveryAttempt');
const { replaySingleEvent } = require('../services/replayService');
const { getHourlyEventBuckets } = require('../services/analyticsService');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { search = '', status = '', limit = '50' } = req.query;
    const query = {};
    if (status) query.status = status;
    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ eventId: regex }, { type: regex }, { endpointPath: regex }];
    }

    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [events, totalCount, byType, hourly] = await Promise.all([
      Event.find(query).sort({ createdAt: -1 }).limit(Math.min(parseInt(limit, 10) || 50, 200)),
      Event.countDocuments(),
      Event.aggregate([
        { $match: { createdAt: { $gte: since24h } } },
        { $group: { _id: '$type', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      getHourlyEventBuckets(24),
    ]);

    return res.json({
      events,
      totalCount,
      byType: byType.map((t) => ({ type: t._id, count: t.count })),
      hourly,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:eventId', async (req, res, next) => {
  try {
    const event = await Event.findOne({ eventId: req.params.eventId });
    if (!event) return res.status(404).json({ error: 'Event not found' });

    const attempts = await DeliveryAttempt.find({ eventId: event.eventId }).sort({
      attemptNumber: 1,
    });
    return res.json({ event, attempts });
  } catch (err) {
    return next(err);
  }
});

router.post('/:eventId/replay', async (req, res, next) => {
  try {
    const event = await replaySingleEvent(req.params.eventId);
    return res.json({ replayed: true, event });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
