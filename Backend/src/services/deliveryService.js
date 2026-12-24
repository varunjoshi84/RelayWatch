const axios = require('axios');
const Event = require('../models/Event');
const Endpoint = require('../models/Endpoint');
const DeliveryAttempt = require('../models/DeliveryAttempt');
const Settings = require('../models/Settings');
const env = require('../config/env');
const { signPayload } = require('../utils/crypto');
const { validateTargetUrl } = require('../utils/urlValidator');
const { computeRetryDelayMs } = require('./retryPolicy');
const { evaluateCircuitState, recordDeliverySuccess, recordDeliveryFailure } = require('./circuitBreaker');
const { checkEndpointRateLimit } = require('./rateLimiter');
const { enqueueDeliveryJob } = require('./queueService');
const { publishRealtimeEvent } = require('../realtime/eventBus');

function categorizeError(statusCode, err) {
  if (err && (err.code === 'ECONNABORTED' || err.message?.toLowerCase().includes('timeout'))) {
    return { label: `Timeout after ${Math.round(env.deliveryTimeoutMs / 1000)} s`, category: 'Timeout' };
  }
  if (statusCode === 429) {
    return { label: '429 Rate Limited', category: '429 Rate Limited' };
  }
  if (statusCode >= 500) {
    return { label: `${statusCode} Server Error`, category: '500 Server Error' };
  }
  if (statusCode) {
    return { label: `${statusCode} ${err?.response?.statusText || 'Error'}`.trim(), category: 'Other' };
  }
  return { label: err?.message || 'Network Error', category: 'Other' };
}

async function processDeliveryJob(eventId, workerId = 'worker-1') {
  const event = await Event.findOne({ eventId });
  if (!event || event.status === 'delivered' || event.status === 'dead') {
    return { skipped: true };
  }

  const endpoint = await Endpoint.findById(event.endpointId);
  if (!endpoint || !endpoint.isActive) {
    event.status = 'dead';
    event.lastError = 'Endpoint inactive or deleted';
    event.failedAt = new Date();
    await event.save();
    return { skipped: true };
  }

  const settings = await Settings.getGlobal();

  // 1. Circuit breaker check
  const circuit = evaluateCircuitState(endpoint, settings);
  if (!circuit.allowed) {
    event.status = 'held';
    event.nextAttemptAt = new Date(Date.now() + circuit.retryAfterMs);
    await event.save();
    await enqueueDeliveryJob(event.eventId, circuit.retryAfterMs);
    await publishRealtimeEvent('event:updated', { eventId: event.eventId, status: 'held' });
    return { held: true, reason: 'circuit_open' };
  }

  if (circuit.shouldTransitionToHalfOpen) {
    endpoint.circuitState = 'half-open';
    await endpoint.save();
  }

  // 2. Endpoint-level rate limit check
  const limit = endpoint.rateLimitPerMinute || settings.rateLimitPerMinute;
  const rate = await checkEndpointRateLimit(endpoint._id.toString(), limit);
  if (!rate.allowed) {
    event.status = 'held';
    event.nextAttemptAt = new Date(Date.now() + rate.retryAfterMs);
    await event.save();
    await enqueueDeliveryJob(event.eventId, rate.retryAfterMs);
    return { held: true, reason: 'rate_limited' };
  }

  // 3. Execute HTTP webhook delivery
  const attemptNumber = event.attempts + 1;
  const startedAt = Date.now();
  const { timestamp, signature } = signPayload(event.payload, endpoint.secret);

  try {
    await validateTargetUrl(endpoint.targetUrl);
    const response = await axios.post(endpoint.targetUrl, event.payload, {
      timeout: env.deliveryTimeoutMs,
      maxRedirects: 0, // Block redirects to prevent SSRF to internal addresses
      headers: {
        'Content-Type': 'application/json',
        'X-RelayWatch-Event': event.type,
        'X-RelayWatch-Event-Id': event.eventId,
        'X-RelayWatch-Timestamp': String(timestamp),
        'X-RelayWatch-Signature': signature,
        ...event.headers,
      },
      validateStatus: (status) => status >= 200 && status < 300,
    });

    const latencyMs = Date.now() - startedAt;
    await DeliveryAttempt.create({
      eventId: event.eventId,
      endpointId: endpoint._id,
      endpointPath: endpoint.path,
      attemptNumber,
      status: 'success',
      statusCode: response.status,
      latencyMs,
      workerId,
    });

    event.attempts = attemptNumber;
    event.status = 'delivered';
    event.lastStatusCode = response.status;
    event.lastError = null;
    event.deliveredAt = new Date();
    await event.save();

    await recordDeliverySuccess(endpoint);
    await publishRealtimeEvent('event:delivered', {
      eventId: event.eventId,
      endpointPath: endpoint.path,
      statusCode: response.status,
      latencyMs,
    });

    return { delivered: true, latencyMs };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const statusCode = err.response?.status || null;
    const { label, category } = categorizeError(statusCode, err);

    await DeliveryAttempt.create({
      eventId: event.eventId,
      endpointId: endpoint._id,
      endpointPath: endpoint.path,
      attemptNumber,
      status: 'failed',
      statusCode,
      latencyMs,
      errorMessage: label,
      errorCategory: category,
      workerId,
    });

    await recordDeliveryFailure(endpoint, label, settings);

    event.attempts = attemptNumber;
    event.lastStatusCode = statusCode;
    event.lastError = label;

    if (attemptNumber >= event.maxAttempts) {
      event.status = 'dead';
      event.failedAt = new Date();
      await event.save();
      await publishRealtimeEvent('event:dead', {
        eventId: event.eventId,
        endpointPath: endpoint.path,
        lastError: label,
      });
      return { dead: true, error: label };
    }

    const delayMs = computeRetryDelayMs(attemptNumber + 1, settings.firstRetryDelaySeconds, true);
    event.status = 'retrying';
    event.nextAttemptAt = new Date(Date.now() + delayMs);
    await event.save();
    await enqueueDeliveryJob(event.eventId, delayMs);

    await publishRealtimeEvent('event:retrying', {
      eventId: event.eventId,
      endpointPath: endpoint.path,
      attemptNumber,
      delayMs,
    });

    return { retrying: true, delayMs, error: label };
  }
}

module.exports = { processDeliveryJob, categorizeError };
