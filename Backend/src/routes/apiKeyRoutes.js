const express = require('express');
const ApiKey = require('../models/ApiKey');
const authJwt = require('../middleware/authJwt');
const requireRole = require('../middleware/requireRole');
const { requireFields } = require('../middleware/validate');
const { generateApiKey } = require('../utils/crypto');

const router = express.Router();

router.use(authJwt);

router.get('/', async (_req, res, next) => {
  try {
    const apiKeys = await ApiKey.find().select('-keyHash').sort({ createdAt: -1 });
    return res.json({ apiKeys });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireRole('admin'), requireFields(['name']), async (req, res, next) => {
  try {
    const { name, projectName, rateLimitPerMinute, requireHmac } = req.body;
    const { raw, hash, prefix } = generateApiKey();
    const record = await ApiKey.create({
      name,
      projectName: projectName || 'default-project',
      keyPrefix: prefix,
      keyHash: hash,
      rateLimitPerMinute: rateLimitPerMinute || 120,
      requireHmac: Boolean(requireHmac),
      createdBy: req.user.id,
    });

    return res.status(201).json({
      apiKey: {
        _id: record._id,
        name: record.name,
        projectName: record.projectName,
        keyPrefix: record.keyPrefix,
        rateLimitPerMinute: record.rateLimitPerMinute,
        requireHmac: record.requireHmac,
        isActive: record.isActive,
        rawKey: raw,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/rotate', requireRole('admin'), async (req, res, next) => {
  try {
    const existing = await ApiKey.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'API key not found' });

    existing.isActive = false;
    existing.revokedAt = new Date();
    await existing.save();

    const { raw, hash, prefix } = generateApiKey();
    const replacement = await ApiKey.create({
      name: existing.name,
      projectName: existing.projectName,
      keyPrefix: prefix,
      keyHash: hash,
      scopes: existing.scopes,
      rateLimitPerMinute: existing.rateLimitPerMinute,
      requireHmac: existing.requireHmac,
      createdBy: req.user.id,
      rotatedFromId: existing._id,
    });

    return res.json({
      rotated: true,
      apiKey: {
        _id: replacement._id,
        name: replacement.name,
        projectName: replacement.projectName,
        keyPrefix: replacement.keyPrefix,
        rateLimitPerMinute: replacement.rateLimitPerMinute,
        requireHmac: replacement.requireHmac,
        isActive: replacement.isActive,
        rawKey: raw,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/revoke', requireRole('admin'), async (req, res, next) => {
  try {
    const apiKey = await ApiKey.findByIdAndUpdate(
      req.params.id,
      { isActive: false, revokedAt: new Date() },
      { new: true }
    ).select('-keyHash');
    if (!apiKey) return res.status(404).json({ error: 'API key not found' });
    return res.json({ revoked: true, apiKey });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
