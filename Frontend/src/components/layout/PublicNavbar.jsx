import logoSvg from '../../assets/logo.svg';

export default function PublicNavbar({ activeView, onNavigate }) {
  return (
    <header className="public-nav">
      <button type="button" className="public-nav-brand" onClick={() => onNavigate('landing')}>
        <img src={logoSvg} alt="RelayWatch" style={{ width: 30, height: 30, borderRadius: 7 }} />
        <span>RelayWatch</span>
      </button>

      <nav className="public-nav-links" aria-label="Public navigation">
        <button
          type="button"
          className={`public-nav-link ${activeView === 'landing' ? 'active' : ''}`}
          onClick={() => onNavigate('landing')}
        >
          Overview
        </button>
        <button
          type="button"
          className={`public-nav-link ${activeView === 'docs' ? 'active' : ''}`}
          onClick={() => onNavigate('docs')}
        >
          Documentation
        </button>
        {activeView !== 'auth' && (
          <button
            type="button"
            className="btn btn-yellow"
            onClick={() => onNavigate('auth')}
          >
            Sign in
          </button>
        )}
      </nav>
    </header>
  );
}
