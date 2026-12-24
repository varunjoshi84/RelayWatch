const Event = require('../models/Event');
const Outbox = require('../models/Outbox');
const Settings = require('../models/Settings');
const { publishRealtimeEvent } = require('../realtime/eventBus');

async function replaySingleEvent(eventId) {
  const event = await Event.findOne({ eventId });
  if (!event) {
    const err = new Error(`Event ${eventId} not found`);
    err.statusCode = 404;
    throw err;
  }

  if (event.status !== 'dead') {
    const err = new Error(`Only dead-lettered events can be replayed (current status: ${event.status})`);
    err.statusCode = 400;
    throw err;
  }

  const settings = await Settings.getGlobal();
  event.status = 'queued';
  event.attempts = 0;
  event.maxAttempts = settings.maxAttempts;
  event.lastError = null;
  event.failedAt = null;
  event.nextAttemptAt = null;
  await event.save();

  await Outbox.create({
    eventId: event.eventId,
    endpointId: event.endpointId,
    status: 'pending',
  });

  await publishRealtimeEvent('event:replayed', { eventId: event.eventId });
  return event;
}

async function replayAllDeadEvents() {
  const deadEvents = await Event.find({ status: 'dead' }).limit(500);
  const settings = await Settings.getGlobal();

  const replayedIds = [];
  for (const event of deadEvents) {
    event.status = 'queued';
    event.attempts = 0;
    event.maxAttempts = settings.maxAttempts;
    event.lastError = null;
    event.failedAt = null;
    event.nextAttemptAt = null;
    await event.save();

    await Outbox.create({
      eventId: event.eventId,
      endpointId: event.endpointId,
      status: 'pending',
    });
    replayedIds.push(event.eventId);
  }

  await publishRealtimeEvent('dlq:replayed_all', { count: replayedIds.length });
  return { count: replayedIds.length, eventIds: replayedIds };
}

module.exports = { replaySingleEvent, replayAllDeadEvents };
