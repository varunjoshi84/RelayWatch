import { useEffect, useState } from 'react';
import { fetchEvents } from '../api/eventsApi';
import PageHeader from '../components/layout/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import HourlyBarChart from '../components/common/HourlyBarChart';
import KeyValueCard from '../components/common/KeyValueCard';
import EventDetailModal from '../components/modals/EventDetailModal';

function formatTime(iso) {
  return iso ? new Date(iso).toTimeString().slice(0, 8) : '--:--:--';
}

export default function EventsPage({ refreshTick }) {
  const [search, setSearch] = useState('');
  const [data, setData] = useState({ events: [], totalCount: 0, byType: [], hourly: [] });
  const [activeEventId, setActiveEventId] = useState(null);

  const load = () => {
    fetchEvents({ search, limit: 30 }).then(setData);
  };

  useEffect(() => {
    load();
  }, [search, refreshTick]);

  const byTypeRows = data.byType.map((item) => ({
    label: item.type,
    value: item.count.toLocaleString(),
  }));

  return (
    <div>
      <PageHeader
        title="Events"
        subtitle={`${data.totalCount.toLocaleString()} received, latest first`}
        rightSlot={
          <input
            type="search"
            className="input-box"
            placeholder="Search by ID or type"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 230 }}
          />
        }
      />

      <div className="data-table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Event ID</th>
              <th>Type</th>
              <th>Endpoint</th>
              <th>Attempts</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {data.events.map((ev) => (
              <tr
                key={ev.eventId}
                className="clickable"
                onClick={() => setActiveEventId(ev.eventId)}
              >
                <td className="tabular">{formatTime(ev.createdAt)}</td>
                <td className="mono">{ev.eventId}</td>
                <td>{ev.type}</td>
                <td>{ev.endpointPath}</td>
                <td className="tabular">{ev.attempts}</td>
                <td>
                  <StatusBadge status={ev.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid-2">
        <HourlyBarChart buckets={data.hourly} />
        <KeyValueCard title="By type, 24h" rows={byTypeRows} />
      </div>

      {activeEventId && (
        <EventDetailModal
          eventId={activeEventId}
          onClose={() => setActiveEventId(null)}
          onReplayed={load}
        />
      )}
    </div>
  );
}
