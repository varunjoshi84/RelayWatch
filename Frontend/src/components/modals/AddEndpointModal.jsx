import { useState } from 'react';
import { createEndpoint } from '../../api/endpointsApi';

export default function AddEndpointModal({ onClose, onCreated }) {
  const [path, setPath] = useState('/webhooks/');
  const [targetUrl, setTargetUrl] = useState('https://');
  const [rateLimitPerMinute, setRateLimitPerMinute] = useState(100);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await createEndpoint({ path, targetUrl, rateLimitPerMinute: Number(rateLimitPerMinute) });
      onCreated();
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create endpoint');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <h2 className="card-title">Add webhook endpoint</h2>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>Path</label>
            <input
              className="input-box"
              style={{ width: '100%' }}
              value={path}
              onChange={(e) => setPath(e.target.value)}
              placeholder="/webhooks/billing"
              required
            />
          </div>
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>Target URL</label>
            <input
              className="input-box"
              style={{ width: '100%' }}
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://api.example.com/webhooks"
              required
            />
          </div>
          <div style={{ marginBottom: 18 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>
              Rate limit (req/min)
            </label>
            <input
              type="number"
              className="input-box"
              style={{ width: '100%' }}
              value={rateLimitPerMinute}
              onChange={(e) => setRateLimitPerMinute(e.target.value)}
              min={1}
              required
            />
          </div>
          {error && <p style={{ color: '#b91c1c', marginBottom: 12, fontSize: 13 }}>{error}</p>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-yellow" disabled={saving}>
              {saving ? 'Creating...' : 'Create endpoint'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
