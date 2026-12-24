import { useEffect, useState } from 'react';
import { fetchDlq, replayAllDlq, replayDlqEvent } from '../api/eventsApi';
import PageHeader from '../components/layout/PageHeader';
import KeyValueCard from '../components/common/KeyValueCard';

function formatTime(iso) {
  return iso ? new Date(iso).toTimeString().slice(0, 8) : '--:--:--';
}

export default function DeadLetterPage({ refreshTick }) {
  const [data, setData] = useState({ totalDead: 0, events: [], byReason: [], byEndpoint: [] });
  const [busy, setBusy] = useState(false);

  const load = () => {
    fetchDlq().then(setData);
  };

  useEffect(() => {
    load();
  }, [refreshTick]);

  async function handleReplayOne(eventId) {
    setBusy(true);
    try {
      await replayDlqEvent(eventId);
      load();
    } finally {
      setBusy(false);
    }
  }

  async function handleReplayAll() {
    setBusy(true);
    try {
      await replayAllDlq();
      load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Dead letter queue"
        subtitle={`${data.totalDead.toLocaleString()} events exhausted all retry attempts`}
        rightSlot={
          <button
            type="button"
            className="btn btn-yellow"
            onClick={handleReplayAll}
            disabled={busy || data.events.length === 0}
          >
            Replay all eligible
          </button>
        }
      />

      <div className="data-table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Event ID</th>
              <th>Endpoint</th>
              <th>Last error</th>
              <th>Failed at</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.events.length === 0 ? (
              <tr>
                <td colSpan={5} className="page-subtitle">
                  Dead letter queue is empty.
                </td>
              </tr>
            ) : (
              data.events.map((ev) => (
                <tr key={ev.eventId}>
                  <td className="mono">{ev.eventId}</td>
                  <td>{ev.endpointPath}</td>
                  <td>{ev.lastError || 'Unknown error'}</td>
                  <td className="tabular">{formatTime(ev.failedAt || ev.updatedAt)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className="btn btn-outline"
                      disabled={busy}
                      onClick={() => handleReplayOne(ev.eventId)}
                    >
                      Replay
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="grid-2">
        <KeyValueCard
          title="Why they died"
          rows={data.byReason.map((r) => ({ label: r.reason, value: r.count.toLocaleString() }))}
        />
        <KeyValueCard
          title="By endpoint"
          rows={data.byEndpoint.map((e) => ({ label: e.endpoint, value: e.count.toLocaleString() }))}
        />
      </div>
    </div>
  );
}
