const express = require('express');
const {
  getOverviewStats,
  getEndpointAnalytics,
  getDlqBreakdown,
  getHourlyEventBuckets,
} = require('../services/analyticsService');

const router = express.Router();

router.get('/overview', async (_req, res, next) => {
  try {
    const overview = await getOverviewStats();
    return res.json(overview);
  } catch (err) {
    return next(err);
  }
});

router.get('/summary', async (_req, res, next) => {
  try {
    const [overview, endpoints, dlq, hourly] = await Promise.all([
      getOverviewStats(),
      getEndpointAnalytics(),
      getDlqBreakdown(),
      getHourlyEventBuckets(24),
    ]);

    const successRates = endpoints.map((ep) => {
      const total = ep.received || 0;
      const rate = total > 0 ? Number(((ep.delivered / total) * 100).toFixed(1)) : 100;
      return { path: ep.path, rate, delivered: ep.delivered, received: total };
    });

    return res.json({
      deliveryRate: overview.deliveryRate,
      totalDead: dlq.totalDead,
      successRates,
      failureReasons: dlq.byReason,
      hourly,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
