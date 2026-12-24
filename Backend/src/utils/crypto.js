const crypto = require('crypto');

function generateEventId() {
  return `evt_${crypto.randomBytes(4).toString('hex')}`;
}

function generateApiKey() {
  const raw = `rw_live_${crypto.randomBytes(20).toString('hex')}`;
  const hash = hashValue(raw);
  const prefix = raw.slice(0, 14);
  return { raw, hash, prefix };
}

function generateRefreshToken() {
  const raw = `rw_rt_${crypto.randomBytes(32).toString('hex')}`;
  const hash = hashValue(raw);
  return { raw, hash };
}

function hashValue(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function signPayload(payload, secret, timestamp = Math.floor(Date.now() / 1000)) {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const signedContent = `${timestamp}.${body}`;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(signedContent)
    .digest('hex');
  return { timestamp, signature: `sha256=${signature}` };
}

function verifyHmacSignature(payload, secret, signatureHeader, timestampHeader) {
  if (!signatureHeader || !secret) return false;
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const content = timestampHeader ? `${timestampHeader}.${body}` : body;
  const expected = `sha256=${crypto.createHmac('sha256', secret).update(content).digest('hex')}`;
  const sigBuf = Buffer.from(signatureHeader);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

module.exports = {
  generateEventId,
  generateApiKey,
  generateRefreshToken,
  hashValue,
  signPayload,
  verifyHmacSignature,
};
