const { signPayload, verifyHmacSignature, generateApiKey } = require('../../src/utils/crypto');

describe('crypto utilities', () => {
  test('signs and verifies valid HMAC-SHA256 payload', () => {
    const payload = { orderId: 'ord_123', amount: 500 };
    const secret = 'whsec_test_secret';
    const { timestamp, signature } = signPayload(payload, secret, 1700000000);

    expect(verifyHmacSignature(payload, secret, signature, timestamp)).toBe(true);
    expect(verifyHmacSignature(payload, 'wrong_secret', signature, timestamp)).toBe(false);
  });

  test('generates prefixed API key with hash', () => {
    const key = generateApiKey();
    expect(key.raw).toMatch(/^rw_live_/);
    expect(key.keyPrefix || key.prefix).toMatch(/^rw_live_/);
    expect(key.hash).toHaveLength(64);
  });
});
