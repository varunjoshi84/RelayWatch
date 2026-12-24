import logoSvg from '../../assets/logo.svg';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'endpoints', label: 'Endpoints' },
  { id: 'events', label: 'Events' },
  { id: 'dlq', label: 'Dead letter queue' },
  { id: 'workers', label: 'Workers' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'settings', label: 'Settings' },
  { id: 'docs', label: 'Documentation' },
];

export default function Sidebar({ activePage, onNavigate, user, onLogout }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <img src={logoSvg} alt="RelayWatch" className="sidebar-logo" />
        <span className="sidebar-title">RelayWatch</span>
      </div>

      <nav className="sidebar-nav" aria-label="Main navigation" style={{ flex: 1 }}>
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${activePage === item.id ? 'active' : ''}`}
            onClick={() => onNavigate(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {user && (
        <div style={{ borderTop: '1px solid #262626', paddingTop: 14, marginTop: 14 }}>
          <div style={{ fontSize: 12, color: '#bbbbbb', marginBottom: 2 }}>{user.email}</div>
          <div style={{ fontSize: 11, color: '#ffd400', marginBottom: 10, textTransform: 'uppercase' }}>
            {user.role}
          </div>
          <button type="button" className="nav-item" onClick={onLogout} style={{ padding: '7px 10px' }}>
            Sign out
          </button>
        </div>
      )}
    </aside>
  );
}
