const IDEMPOTENCY_PATTERN = /^[a-zA-Z0-9._:-]{4,128}$/;

function validateIdempotency(req, res, next) {
  const rawKey = req.headers['idempotency-key'] || req.body?.idempotencyKey;
  if (!rawKey) return next();

  const key = String(rawKey).trim();
  if (!IDEMPOTENCY_PATTERN.test(key)) {
    return res.status(400).json({
      error: 'Invalid Idempotency-Key: must be 4-128 chars (alphanumeric, ., _, :, -)',
    });
  }

  req.idempotencyKey = key;
  return next();
}

module.exports = validateIdempotency;
