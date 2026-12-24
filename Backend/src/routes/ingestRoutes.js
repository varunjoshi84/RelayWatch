const express = require('express');
const authApiKey = require('../middleware/authApiKey');
const ingestRateLimiter = require('../middleware/ingestRateLimiter');
const validateIdempotency = require('../middleware/validateIdempotency');
const verifyHmac = require('../middleware/verifyHmac');
const { requireFields } = require('../middleware/validate');
const { ingestWebhookEvent } = require('../services/ingestionService');

const router = express.Router();

router.post(
  '/',
  authApiKey,
  ingestRateLimiter,
  requireFields(['type', 'endpointPath', 'payload']),
  validateIdempotency,
  verifyHmac,
  async (req, res, next) => {
    try {
      const idempotencyKey = req.idempotencyKey || undefined;
      const { type, endpointPath, payload, headers } = req.body;

      const { event, duplicate } = await ingestWebhookEvent({
        type,
        endpointPath,
        payload,
        headers,
        idempotencyKey,
      });

      return res.status(duplicate ? 200 : 202).json({
        accepted: true,
        duplicate,
        eventId: event.eventId,
        status: event.status,
      });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
