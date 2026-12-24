import { useEffect, useState } from 'react';
import { fetchOverview } from '../api/monitoringApi';
import { replayEvent } from '../api/eventsApi';
import PageHeader from '../components/layout/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import HourlyBarChart from '../components/common/HourlyBarChart';
import KeyValueCard from '../components/common/KeyValueCard';

function formatTime(iso) {
  if (!iso) return '--:--:--';
  return new Date(iso).toTimeString().slice(0, 8);
}

function buildHeadline(endpoints = []) {
  const paused = endpoints.filter((e) => e.circuitState === 'open').map((e) => `${e.path} is paused.`);
  const failing = endpoints
    .filter((e) => e.circuitState !== 'open' && e.consecutiveFailures > 0)
    .map((e) => `${e.path} is failing.`);
  const parts = [...paused, ...failing];
  return parts.length > 0 ? parts.join(' ') : 'All endpoints healthy.';
}

export default function OverviewPage({ refreshTick }) {
  const [data, setData] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [replaying, setReplaying] = useState(false);

  const load = () => {
    fetchOverview().then((res) => {
      setData(res);
      if (!selectedEvent && res.latestEvents?.length > 0) {
        const preferred = res.latestEvents.find((e) => e.status === 'held') || res.latestEvents[0];
        setSelectedEvent(preferred);
      }
    });
  };

  useEffect(() => {
    load();
  }, [refreshTick]);

  async function handleReplaySelected() {
    if (!selectedEvent) return;
    setReplaying(true);
    try {
      await replayEvent(selectedEvent.eventId);
      load();
    } finally {
      setReplaying(false);
    }
  }

  if (!data) return <p className="page-subtitle">Loading overview...</p>;

  const attentionRows = [
    ...data.endpoints
      .filter((e) => e.circuitState === 'open')
      .map((e) => ({ label: e.path, value: 'Circuit open' })),
    ...data.endpoints
      .filter((e) => e.circuitState !== 'open' && e.consecutiveFailures > 0)
      .map((e) => ({ label: e.path, value: `${e.consecutiveFailures} failures` })),
    { label: 'Dead letter queue', value: `${data.dead.toLocaleString()} to replay` },
  ];

  return (
    <div>
      <PageHeader title={buildHeadline(data.endpoints)} subtitle="Last 24 hours, live data" />

      <section className="hero-summary">
        <div className="pipeline">
          <div className="hero-metric">
            <div className="hero-metric-label">Ingested</div>
            <div className="hero-metric-value tabular">{data.ingested.toLocaleString()}</div>
            <div className="hero-metric-sub">events accepted</div>
          </div>
          <div className="hero-metric">
            <div className="hero-metric-label">Queued or retrying</div>
            <div className="hero-metric-value tabular">{data.queuedOrRetrying.toLocaleString()}</div>
            <div className="hero-metric-sub">waiting in Redis</div>
          </div>
          <div className="hero-metric">
            <div className="hero-metric-label">Workers</div>
            <div className="hero-metric-value tabular">
              {data.workers.online} of {data.workers.total}
            </div>
            <div className="hero-metric-sub">{data.workers.eventsPerMinute} events per minute now</div>
          </div>
          <div className="hero-metric">
            <div className="hero-metric-label">Delivered</div>
            <div className="hero-metric-value tabular">{data.delivered.toLocaleString()}</div>
            <div className="hero-metric-sub">{data.deliveryRate}% of ingested</div>
          </div>
          <div className="hero-metric hero-metric-yellow">
            <div className="hero-metric-label">Dead letter</div>
            <div className="hero-metric-value tabular">{data.dead.toLocaleString()}</div>
            <div className="hero-metric-sub">{data.deadRate}%, needs replay</div>
          </div>
        </div>
      </section>

      <div className="grid-overview-mid">
        <section className="card">
          <h2 className="card-title">Live events</h2>
          {data.latestEvents.length === 0 ? (
            <p className="page-subtitle">No events ingested yet.</p>
          ) : (
            data.latestEvents.slice(0, 6).map((ev) => (
              <div
                key={ev.eventId}
                className="live-events-row"
                onClick={() => setSelectedEvent(ev)}
              >
                <span className="tabular">{formatTime(ev.createdAt)}</span>
                <span>
                  <strong>{ev.type}</strong> {ev.endpointPath}
                </span>
                <StatusBadge status={ev.status} />
              </div>
            ))
          )}
        </section>

        <section className="card-dark">
          {selectedEvent ? (
            <>
              <div>
                <div className="inspector-id mono">{selectedEvent.eventId}</div>
                <div className="inspector-sub">
                  {selectedEvent.type} to {selectedEvent.endpointPath}
                </div>
                <div className="inspector-detail">
                  Attempt {selectedEvent.attempts} of {selectedEvent.maxAttempts}
                </div>
                <div className="inspector-detail">
                  {selectedEvent.lastError || (selectedEvent.status === 'delivered' ? '200 OK' : 'Queued')}
                </div>
                {selectedEvent.status === 'held' && (
                  <div className="inspector-warn">Held until the circuit half-opens</div>
                )}
              </div>
              {selectedEvent.status === 'dead' && (
                <button
                  type="button"
                  className="btn btn-yellow btn-full"
                  onClick={handleReplaySelected}
                  disabled={replaying}
                >
                  {replaying ? 'Replaying...' : 'Replay event'}
                </button>
              )}
            </>
          ) : (
            <div className="inspector-sub">Select an event to inspect</div>
          )}
        </section>
      </div>

      <div className="grid-2">
        <HourlyBarChart buckets={data.hourly} />
        <KeyValueCard title="Needs attention" rows={attentionRows} />
      </div>
    </div>
  );
}
