const ApiKey = require('../models/ApiKey');
const { hashValue } = require('../utils/crypto');

async function authApiKey(req, res, next) {
  const rawKey = req.headers['x-api-key'];
  if (!rawKey) {
    return res.status(401).json({ error: 'Missing x-api-key header' });
  }

  try {
    const keyHash = hashValue(rawKey);
    const apiKey = await ApiKey.findOne({ keyHash, isActive: true, revokedAt: null });
    if (!apiKey) {
      return res.status(401).json({ error: 'Invalid or revoked API key' });
    }

    if (apiKey.expiresAt && new Date(apiKey.expiresAt).getTime() <= Date.now()) {
      return res.status(401).json({ error: 'API key has expired' });
    }

    apiKey.lastUsedAt = new Date();
    await apiKey.save();
    req.apiKey = apiKey;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = authApiKey;
