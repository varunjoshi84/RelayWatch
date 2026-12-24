import { useEffect, useState } from 'react';
import { fetchEventDetail, replayEvent } from '../../api/eventsApi';
import StatusBadge from '../common/StatusBadge';

export default function EventDetailModal({ eventId, onClose, onReplayed }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [replaying, setReplaying] = useState(false);

  useEffect(() => {
    fetchEventDetail(eventId)
      .then(setDetail)
      .finally(() => setLoading(false));
  }, [eventId]);

  async function handleReplay() {
    setReplaying(true);
    try {
      await replayEvent(eventId);
      onReplayed?.();
      onClose();
    } finally {
      setReplaying(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 580 }} onClick={(e) => e.stopPropagation()}>
        {loading || !detail ? (
          <p>Loading event details...</p>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 className="mono" style={{ fontSize: 18 }}>{detail.event.eventId}</h2>
              <StatusBadge status={detail.event.status} />
            </div>
            <p className="page-subtitle" style={{ marginBottom: 16 }}>
              {detail.event.type} → {detail.event.endpointPath} (Attempts: {detail.event.attempts}/{detail.event.maxAttempts})
            </p>
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Payload</div>
              <pre
                className="mono"
                style={{
                  background: '#f6f6f6',
                  padding: 12,
                  borderRadius: 6,
                  fontSize: 12,
                  overflowX: 'auto',
                }}
              >
                {JSON.stringify(detail.event.payload, null, 2)}
              </pre>
            </div>
            <div style={{ marginBottom: 18 }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Delivery history</div>
              {detail.attempts.length === 0 ? (
                <p className="page-subtitle">No delivery attempts recorded yet.</p>
              ) : (
                detail.attempts.map((a) => (
                  <div key={a._id} className="kv-row">
                    <span>
                      Attempt #{a.attemptNumber} ({a.workerId})
                    </span>
                    <span className="tabular">
                      {a.status === 'success' ? `${a.statusCode} OK · ${a.latencyMs} ms` : a.errorMessage}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-outline" onClick={onClose}>
                Close
              </button>
              {detail.event.status === 'dead' && (
                <button type="button" className="btn btn-yellow" onClick={handleReplay} disabled={replaying}>
                  {replaying ? 'Replaying...' : 'Replay event'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
