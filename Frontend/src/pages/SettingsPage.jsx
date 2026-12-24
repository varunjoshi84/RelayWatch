import { useEffect, useState } from 'react';
import { fetchSettings, updateSettings } from '../api/settingsApi';
import {
  createApiKey,
  fetchApiKeys,
  fetchSessions,
  logoutAllSessions,
  revokeApiKey,
  revokeSession,
  rotateApiKey,
} from '../api/authApi';
import PageHeader from '../components/layout/PageHeader';
import KeyValueCard from '../components/common/KeyValueCard';
import StatusBadge from '../components/common/StatusBadge';

function buildPreviewSchedule(maxAttempts, firstDelay) {
  const count = Math.max(1, Math.min(20, Number(maxAttempts) || 5));
  const base = Math.max(1, Number(firstDelay) || 2);
  const rows = [];
  for (let i = 1; i <= count; i += 1) {
    rows.push({
      label: `Attempt ${i}`,
      value: i === 1 ? 'immediately' : `after ${base * Math.pow(2, i - 2)} s`,
    });
  }
  return rows;
}

function formatUserAgent(ua = '') {
  if (/curl/i.test(ua)) return 'curl';
  if (/postman/i.test(ua)) return 'Postman';

  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua)
    ? 'Chrome'
    : /Firefox\//i.test(ua)
    ? 'Firefox'
    : /Safari\//i.test(ua)
    ? 'Safari'
    : null;

  const os = /Mac OS X|Macintosh/i.test(ua)
    ? 'macOS'
    : /Windows/i.test(ua)
    ? 'Windows'
    : /iPhone|iPad/i.test(ua)
    ? 'iOS'
    : /Android/i.test(ua)
    ? 'Android'
    : /Linux/i.test(ua)
    ? 'Linux'
    : null;

  if (browser && os) return `${browser} on ${os}`;
  if (browser) return browser;
  if (os) return os;
  return 'Unknown client';
}

function formatLastActive(iso) {
  if (!iso) return 'unknown';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export default function SettingsPage() {
  const [form, setForm] = useState({
    maxAttempts: 5,
    firstRetryDelaySeconds: 2,
    rateLimitPerMinute: 100,
    failuresBeforeCircuitOpens: 5,
    circuitCooldownSeconds: 60,
  });
  const [apiKeys, setApiKeys] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [newKeyName, setNewKeyName] = useState('');
  const [revealedKey, setRevealedKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const loadAll = () => {
    fetchSettings().then((res) => res.settings && setForm(res.settings));
    fetchApiKeys().then(setApiKeys).catch(() => {});
    fetchSessions()
      .then((res) => {
        setSessions(res.sessions || []);
        setCurrentSessionId(res.currentSessionId || null);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadAll();
  }, []);

  function updateField(key, val) {
    setSavedMsg('');
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  async function handleSave() {
    setSaving(true);
    setSavedMsg('');
    try {
      const res = await updateSettings(form);
      setForm(res.settings);
      setSavedMsg('Saved');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateKey(e) {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    const created = await createApiKey({ name: newKeyName.trim() });
    setRevealedKey(created.rawKey);
    setNewKeyName('');
    loadAll();
  }

  async function handleRotateKey(key) {
    if (
      !window.confirm(
        `Rotate API key "${key.name}"? The current key will stop working immediately.`
      )
    ) {
      return;
    }
    const res = await rotateApiKey(key._id);
    setRevealedKey(res.apiKey.rawKey);
    loadAll();
  }

  async function handleRevokeKey(key) {
    if (
      !window.confirm(
        `Revoke API key "${key.name}"? Any integration using it will immediately fail.`
      )
    ) {
      return;
    }
    await revokeApiKey(key._id);
    loadAll();
  }

  async function handleRevokeSession(session) {
    const isCurrent = session._id === currentSessionId;
    const message = isCurrent
      ? 'Revoke your current session? This will sign you out immediately.'
      : 'Revoke this session? That device will be signed out.';
    if (!window.confirm(message)) return;

    await revokeSession(session._id);
    if (isCurrent) {
      localStorage.removeItem('rw_token');
      localStorage.removeItem('rw_refresh_token');
      window.dispatchEvent(new Event('rw:auth-expired'));
      return;
    }
    loadAll();
  }

  async function handleLogoutAll() {
    if (
      !window.confirm(
        'Revoke all active sessions? Every device including this one will be signed out.'
      )
    ) {
      return;
    }
    await logoutAllSessions();
    localStorage.removeItem('rw_token');
    localStorage.removeItem('rw_refresh_token');
    window.dispatchEvent(new Event('rw:auth-expired'));
  }

  const retryRows = buildPreviewSchedule(form.maxAttempts, form.firstRetryDelaySeconds);
  const circuitRows = [
    { label: 'Closed', value: 'sending normally' },
    { label: 'Open', value: 'events are held' },
    { label: 'Half-open', value: 'one test request' },
  ];

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Delivery rules, Project API keys, and active sessions"
        rightSlot={
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {savedMsg && <span className="page-subtitle">{savedMsg}</span>}
            <button type="button" className="btn btn-yellow" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        }
      />

      <div className="settings-form">
        <div className="settings-row">
          <label htmlFor="maxAttempts">Maximum attempts</label>
          <input
            id="maxAttempts"
            type="number"
            className="input-box tabular"
            value={form.maxAttempts}
            onChange={(e) => updateField('maxAttempts', e.target.value)}
            min={1}
            max={20}
          />
        </div>
        <div className="settings-row">
          <label htmlFor="firstRetryDelaySeconds">First retry delay, seconds</label>
          <input
            id="firstRetryDelaySeconds"
            type="number"
            className="input-box tabular"
            value={form.firstRetryDelaySeconds}
            onChange={(e) => updateField('firstRetryDelaySeconds', e.target.value)}
            min={1}
          />
        </div>
        <div className="settings-row">
          <label htmlFor="rateLimitPerMinute">Rate limit, requests per minute</label>
          <input
            id="rateLimitPerMinute"
            type="number"
            className="input-box tabular"
            value={form.rateLimitPerMinute}
            onChange={(e) => updateField('rateLimitPerMinute', e.target.value)}
            min={1}
          />
        </div>
        <div className="settings-row">
          <label htmlFor="failuresBeforeCircuitOpens">Failures before circuit opens</label>
          <input
            id="failuresBeforeCircuitOpens"
            type="number"
            className="input-box tabular"
            value={form.failuresBeforeCircuitOpens}
            onChange={(e) => updateField('failuresBeforeCircuitOpens', e.target.value)}
            min={1}
          />
        </div>
        <div className="settings-row">
          <label htmlFor="circuitCooldownSeconds">Circuit cooldown, seconds</label>
          <input
            id="circuitCooldownSeconds"
            type="number"
            className="input-box tabular"
            value={form.circuitCooldownSeconds}
            onChange={(e) => updateField('circuitCooldownSeconds', e.target.value)}
            min={5}
          />
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 24 }}>
        <KeyValueCard
          title="Retry schedule"
          rows={retryRows}
          footer={<p className="settings-note">Jitter is added to each delay.</p>}
        />
        <KeyValueCard title="Circuit breaker" rows={circuitRows} />
      </div>

      <section className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 className="card-title" style={{ marginBottom: 0 }}>Project API keys</h2>
          <form onSubmit={handleCreateKey} style={{ display: 'flex', gap: 8 }}>
            <input
              className="input-box"
              placeholder="New key name"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
            />
            <button type="submit" className="btn btn-yellow">Create key</button>
          </form>
        </div>

        {revealedKey && (
          <div style={{ background: '#ffd400', padding: '10px 14px', borderRadius: 6, marginBottom: 14 }}>
            <strong>Copy your new API key now:</strong>{' '}
            <span className="mono">{revealedKey}</span>
          </div>
        )}

        {apiKeys.map((k) => (
          <div key={k._id} className="kv-row">
            <div>
              <strong>{k.name}</strong>{' '}
              <span className="mono" style={{ color: '#555555' }}>({k.keyPrefix}…)</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <StatusBadge status={k.isActive ? 'active' : 'dead'} />
              {k.isActive && (
                <>
                  <button type="button" className="btn btn-outline" onClick={() => handleRotateKey(k)}>
                    Rotate
                  </button>
                  <button type="button" className="btn btn-red-outline" onClick={() => handleRevokeKey(k)}>
                    Revoke
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </section>

      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 className="card-title" style={{ marginBottom: 0 }}>Active sessions</h2>
          <button type="button" className="btn btn-red" onClick={handleLogoutAll}>
            Revoke all sessions
          </button>
        </div>
        {sessions.map((s) => (
          <div key={s._id} className="kv-row">
            <div>
              <strong>{formatUserAgent(s.userAgent)}</strong>
              {s._id === currentSessionId && <strong> (current)</strong>}
              <span className="page-subtitle" style={{ marginLeft: 10 }}>
                Last active {formatLastActive(s.lastUsedAt || s.createdAt)}
              </span>
            </div>
            <button type="button" className="btn btn-red-outline" onClick={() => handleRevokeSession(s)}>
              Revoke
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
