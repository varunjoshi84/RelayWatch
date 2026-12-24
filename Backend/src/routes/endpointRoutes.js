const express = require('express');
const Endpoint = require('../models/Endpoint');
const requireRole = require('../middleware/requireRole');
const { requireFields } = require('../middleware/validate');
const { getEndpointAnalytics } = require('../services/analyticsService');
const { validateTargetUrl } = require('../utils/urlValidator');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const endpoints = await getEndpointAnalytics();
    return res.json({ endpoints });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireRole('admin'), requireFields(['path', 'targetUrl']), async (req, res, next) => {
  try {
    const { path, targetUrl, secret, description, rateLimitPerMinute } = req.body;
    const safeTargetUrl = await validateTargetUrl(targetUrl);
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const existing = await Endpoint.findOne({ path: normalizedPath });
    if (existing) {
      return res.status(409).json({ error: `Endpoint ${normalizedPath} already exists` });
    }

    const endpoint = await Endpoint.create({
      path: normalizedPath,
      targetUrl: safeTargetUrl,
      secret: secret || `whsec_${Date.now().toString(36)}`,
      description: description || '',
      rateLimitPerMinute: rateLimitPerMinute || 100,
    });
    return res.status(201).json({ endpoint });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/reset-circuit', requireRole('admin'), async (req, res, next) => {
  try {
    const endpoint = await Endpoint.findById(req.params.id);
    if (!endpoint) return res.status(404).json({ error: 'Endpoint not found' });

    endpoint.circuitState = 'closed';
    endpoint.consecutiveFailures = 0;
    endpoint.circuitOpenedAt = null;
    endpoint.lastError = null;
    await endpoint.save();
    return res.json({ endpoint });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const endpoint = await Endpoint.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!endpoint) return res.status(404).json({ error: 'Endpoint not found' });
    return res.json({ deleted: true, id: endpoint._id });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
