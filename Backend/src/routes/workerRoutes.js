const express = require('express');
const { getWorkerAndQueueStats } = require('../services/analyticsService');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const stats = await getWorkerAndQueueStats();
    return res.json(stats);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
