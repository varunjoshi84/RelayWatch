const mongoose = require('mongoose');
const Event = require('../models/Event');
const Outbox = require('../models/Outbox');
const Endpoint = require('../models/Endpoint');
const Settings = require('../models/Settings');
const { generateEventId } = require('../utils/crypto');
const { publishRealtimeEvent } = require('../realtime/eventBus');

async function ingestWebhookEvent({ type, endpointPath, payload, headers = {}, idempotencyKey }) {
  const endpoint = await Endpoint.findOne({ path: endpointPath, isActive: true });
  if (!endpoint) {
    const err = new Error(`Active endpoint not found for path: ${endpointPath}`);
    err.statusCode = 404;
    throw err;
  }

  // Idempotency check: return existing event if key was already ingested
  if (idempotencyKey) {
    const existing = await Event.findOne({ idempotencyKey });
    if (existing) {
      return { event: existing, duplicate: true };
    }
  }

  const settings = await Settings.getGlobal();
  const eventId = generateEventId();
  const resolvedKey = idempotencyKey || `${endpointPath}:${eventId}`;

  const eventData = {
    eventId,
    idempotencyKey: resolvedKey,
    type,
    endpointId: endpoint._id,
    endpointPath: endpoint.path,
    payload,
    headers,
    status: 'queued',
    attempts: 0,
    maxAttempts: settings.maxAttempts,
  };

  let createdEvent;
  try {
    // Attempt transactional outbox write (works on MongoDB replica sets / Atlas)
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const [ev] = await Event.create([eventData], { session });
        await Outbox.create(
          [{ eventId: ev.eventId, endpointId: endpoint._id, status: 'pending' }],
          { session }
        );
        createdEvent = ev;
      });
    } finally {
      await session.endSession();
    }
  } catch (txErr) {
    // Fallback for standalone local MongoDB without replica set
    if (txErr.message && txErr.message.includes('Transaction numbers')) {
      createdEvent = await Event.create(eventData);
      await Outbox.create({
        eventId: createdEvent.eventId,
        endpointId: endpoint._id,
        status: 'pending',
      });
    } else {
      throw txErr;
    }
  }

  await publishRealtimeEvent('event:ingested', {
    eventId: createdEvent.eventId,
    type: createdEvent.type,
    endpointPath: createdEvent.endpointPath,
    status: createdEvent.status,
  });

  return { event: createdEvent, duplicate: false };
}

module.exports = { ingestWebhookEvent };
