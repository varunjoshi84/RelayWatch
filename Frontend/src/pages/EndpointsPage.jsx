import { useEffect, useState } from 'react';
import { fetchEndpoints, resetEndpointCircuit } from '../api/endpointsApi';
import PageHeader from '../components/layout/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import KeyValueCard from '../components/common/KeyValueCard';
import AddEndpointModal from '../components/modals/AddEndpointModal';

function formatLatency(ms) {
  if (!ms) return '—';
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;
}

function getEndpointStatus(ep) {
  if (ep.circuitState === 'open') return 'open';
  if (ep.circuitState === 'half-open') return 'half-open';
  if ((ep.dead || 0) > 0 || (ep.consecutiveFailures || 0) > 0) return 'failing';
  if ((ep.received || 0) === 0) return 'no traffic';
  return 'healthy';
}

export default function EndpointsPage({ refreshTick, user }) {
  const isAdmin = user?.role === 'admin';
  const [endpoints, setEndpoints] = useState([]);
  const [selected, setSelected] = useState(null);
  const [showAdd, setShowAdd] = useState(false);

  const load = () => {
    fetchEndpoints().then((list) => {
      setEndpoints(list);
      const openEp = list.find((e) => e.circuitState === 'open') || list[0] || null;
      setSelected(openEp);
    });
  };

  useEffect(() => {
    load();
  }, [refreshTick]);

  async function handleResetCircuit(id) {
    await resetEndpointCircuit(id);
    load();
  }

  const circuitRows = selected
    ? [
        { label: 'Circuit state', value: selected.circuitState },
        { label: 'Consecutive failures', value: `${selected.consecutiveFailures}` },
        { label: 'Held events', value: `${selected.queued || 0}` },
        { label: 'Rate limit', value: `${selected.rateLimitPerMinute} req/min` },
        { label: 'Last error', value: selected.lastError || 'None' },
      ]
    : [];

  const latencyRows = endpoints.map((ep) => ({
    label: ep.path,
    value: formatLatency(ep.p95LatencyMs),
  }));

  return (
    <div>
      <PageHeader
        title="Endpoints"
        subtitle="Last 24 hours, live data"
        rightSlot={
          isAdmin ? (
            <button type="button" className="btn btn-yellow" onClick={() => setShowAdd(true)}>
              Add endpoint
            </button>
          ) : null
        }
      />

      <div className="data-table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Endpoint</th>
              <th>Status</th>
              <th>Received</th>
              <th>Delivered</th>
              <th>Queued</th>
              <th>Dead</th>
            </tr>
          </thead>
          <tbody>
            {endpoints.map((ep) => (
              <tr key={ep._id} className="clickable" onClick={() => setSelected(ep)}>
                <td>{ep.path}</td>
                <td>
                  <StatusBadge status={getEndpointStatus(ep)} />
                </td>
                <td className="tabular">{(ep.received || 0).toLocaleString()}</td>
                <td className="tabular">{(ep.delivered || 0).toLocaleString()}</td>
                <td className="tabular">{(ep.queued || 0).toLocaleString()}</td>
                <td className="tabular">{(ep.dead || 0).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid-2">
        <KeyValueCard
          title={selected ? `${selected.path}: circuit ${selected.circuitState}` : 'Circuit details'}
          rows={circuitRows}
          footer={
            isAdmin && selected && selected.circuitState !== 'closed' ? (
              <div style={{ marginTop: 14 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => handleResetCircuit(selected._id)}
                >
                  Reset circuit to closed
                </button>
              </div>
            ) : null
          }
        />
        <KeyValueCard title="Latency, p95" rows={latencyRows} />
      </div>

      {showAdd && <AddEndpointModal onClose={() => setShowAdd(false)} onCreated={load} />}
    </div>
  );
}
