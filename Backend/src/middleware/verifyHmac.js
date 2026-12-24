const Endpoint = require('../models/Endpoint');
const env = require('../config/env');
const { verifyHmacSignature } = require('../utils/crypto');

async function verifyHmac(req, res, next) {
  const signature = req.headers['x-relaywatch-signature'];
  const requiresHmac = Boolean(req.apiKey?.requireHmac);

  if (!signature && !requiresHmac) {
    return next();
  }

  if (!signature && requiresHmac) {
    return res.status(401).json({ error: 'Missing x-relaywatch-signature header' });
  }

  const timestamp = req.headers['x-relaywatch-timestamp'];
  if (timestamp) {
    const tsNum = Number(timestamp);
    const nowSec = Math.floor(Date.now() / 1000);
    if (Number.isNaN(tsNum) || Math.abs(nowSec - tsNum) > env.hmacMaxSkewSeconds) {
      return res.status(401).json({ error: 'Webhook timestamp outside allowed skew window' });
    }
  }

  const endpointPath = req.body?.endpointPath;
  if (!endpointPath) {
    return res.status(400).json({ error: 'endpointPath is required when verifying HMAC' });
  }

  const endpoint = await Endpoint.findOne({ path: endpointPath, isActive: true });
  if (!endpoint) {
    return res.status(404).json({ error: `Endpoint ${endpointPath} not found` });
  }

  const valid = verifyHmacSignature(
    req.body.payload ?? req.body,
    endpoint.secret,
    signature,
    timestamp
  );

  if (!valid) {
    return res.status(401).json({ error: 'Invalid HMAC webhook signature' });
  }

  req.verifiedEndpoint = endpoint;
  return next();
}

module.exports = verifyHmac;
