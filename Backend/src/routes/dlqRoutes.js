const express = require('express');
const { getDlqBreakdown } = require('../services/analyticsService');
const { replaySingleEvent, replayAllDeadEvents } = require('../services/replayService');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const data = await getDlqBreakdown();
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

router.post('/replay-all', async (_req, res, next) => {
  try {
    const result = await replayAllDeadEvents();
    return res.json(result);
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
