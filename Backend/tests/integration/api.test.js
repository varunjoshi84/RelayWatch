const request = require('supertest');
const jwt = require('jsonwebtoken');
const env = require('../../src/config/env');

jest.mock('../../src/models/ApiKey', () => ({
  findOne: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  create: jest.fn(),
  find: jest.fn(),
}));
jest.mock('../../src/services/ingestionService', () => ({
  ingestWebhookEvent: jest.fn(),
}));
jest.mock('../../src/models/Settings', () => ({
  getGlobal: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));
jest.mock('../../src/middleware/ingestRateLimiter', () => (_req, _res, next) => next());

const ApiKey = require('../../src/models/ApiKey');
const Settings = require('../../src/models/Settings');
const { ingestWebhookEvent } = require('../../src/services/ingestionService');
const { validateTargetUrl } = require('../../src/utils/urlValidator');
const { createApp } = require('../../src/processes/apiServer');

describe('RelayWatch API & Auth Layers integration', () => {
  const app = createApp();
  const adminToken = jwt.sign({ id: 'u1', email: 'admin@rw.dev', role: 'admin', sid: 's1' }, env.jwtSecret);
  const devToken = jwt.sign({ id: 'u2', email: 'dev@rw.dev', role: 'developer', sid: 's2' }, env.jwtSecret);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('GET /api/health returns 200 ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('Layer 1: GET /api/settings rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/settings');
    expect(res.status).toBe(401);
  });

  test('Layer 1 RBAC: PUT /api/settings rejects developer role with 403', async () => {
    const res = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${devToken}`)
      .send({ maxAttempts: 7 });
    expect(res.status).toBe(403);
  });

  test('Layer 1: GET /api/settings succeeds with valid admin JWT', async () => {
    Settings.getGlobal.mockResolvedValue({
      maxAttempts: 5,
      firstRetryDelaySeconds: 2,
      rateLimitPerMinute: 100,
      failuresBeforeCircuitOpens: 5,
      circuitCooldownSeconds: 60,
    });

    const res = await request(app)
      .get('/api/settings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.settings.maxAttempts).toBe(5);
    expect(res.body.retrySchedule).toHaveLength(5);
  });

  test('Layer 2: POST /api/ingest rejects missing x-api-key', async () => {
    const res = await request(app).post('/api/ingest').send({
      type: 'payment.success',
      endpointPath: '/webhooks/payment',
      payload: { ok: true },
    });
    expect(res.status).toBe(401);
  });

  test('Layer 2: POST /api/ingest rejects invalid Idempotency-Key format', async () => {
    ApiKey.findOne.mockResolvedValue({
      _id: 'key1',
      isActive: true,
      requireHmac: false,
      save: jest.fn().mockResolvedValue(true),
    });

    const res = await request(app)
      .post('/api/ingest')
      .set('x-api-key', 'rw_live_valid_key')
      .set('idempotency-key', 'bad key!')
      .send({
        type: 'payment.success',
        endpointPath: '/webhooks/payment',
        payload: { amount: 100 },
      });

    expect(res.status).toBe(400);
  });

  test('Layer 2: POST /api/ingest enforces HMAC when API key has requireHmac=true', async () => {
    ApiKey.findOne.mockResolvedValue({
      _id: 'key1',
      isActive: true,
      requireHmac: true,
      save: jest.fn().mockResolvedValue(true),
    });

    const res = await request(app)
      .post('/api/ingest')
      .set('x-api-key', 'rw_live_valid_key')
      .set('idempotency-key', 'idem-valid-1')
      .send({
        type: 'payment.success',
        endpointPath: '/webhooks/payment',
        payload: { amount: 100 },
      });

    expect(res.status).toBe(401);
  });

  test('Layer 2: POST /api/ingest accepts valid API key and returns 202', async () => {
    ApiKey.findOne.mockResolvedValue({
      _id: 'key1',
      isActive: true,
      requireHmac: false,
      save: jest.fn().mockResolvedValue(true),
    });
    ingestWebhookEvent.mockResolvedValue({
      event: { eventId: 'evt_test1234', status: 'queued' },
      duplicate: false,
    });

    const res = await request(app)
      .post('/api/ingest')
      .set('x-api-key', 'rw_live_valid_key')
      .set('idempotency-key', 'idem-valid-2')
      .send({
        type: 'payment.success',
        endpointPath: '/webhooks/payment',
        payload: { amount: 100 },
      });

    expect(res.status).toBe(202);
    expect(res.body.eventId).toBe('evt_test1234');
  });

  test('Layer 1 RBAC: POST /api/endpoints/:id/reset-circuit rejects developer with 403', async () => {
    const res = await request(app)
      .post('/api/endpoints/ep1/reset-circuit')
      .set('Authorization', `Bearer ${devToken}`);
    expect(res.status).toBe(403);
  });

  test('SSRF protection: blocks localhost and private/metadata IPs on endpoint creation', async () => {
    for (const badUrl of [
      'http://localhost:8080/hook',
      'http://127.0.0.1:5001/hook',
      'http://169.254.169.254/latest/meta-data/',
      'http://10.0.0.5/internal',
    ]) {
      await expect(validateTargetUrl(badUrl)).rejects.toThrow();
    }
  });
});
