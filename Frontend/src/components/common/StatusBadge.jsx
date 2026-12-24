const LABEL_MAP = {
  delivered: 'Delivered',
  healthy: 'Healthy',
  online: 'Online',
  active: 'Active',
  retrying: 'Retrying',
  held: 'Held',
  failing: 'Failing',
  queued: 'Queued',
  open: 'Open',
  'half-open': 'Half-open',
  'no traffic': 'No traffic',
  dead: 'Dead',
  offline: 'Offline',
};

const green = { background: '#15803D', color: '#ffffff' };
const yellow = { background: '#ffd400', color: '#000000' };
const red = { background: '#e50914', color: '#ffffff' };

const STATUS_STYLES = {
  healthy: green,
  delivered: green,
  online: green,
  active: { background: 'transparent', color: '#15803D', padding: '3px 0' },
  failing: yellow,
  retrying: yellow,
  held: yellow,
  'half-open': yellow,
  dead: red,
  open: red,
  offline: red,
};

export default function StatusBadge({ status, className = '' }) {
  const key = String(status || '').toLowerCase();
  const label = LABEL_MAP[key] || status;
  const style = STATUS_STYLES[key] || { background: 'transparent', color: '#000000', padding: '3px 0' };

  return (
    <span className={`badge ${className}`.trim()} style={style}>
      {label}
    </span>
  );
}
