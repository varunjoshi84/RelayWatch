import { useEffect, useState } from 'react';
import Sidebar from './components/layout/Sidebar';
import PublicNavbar from './components/layout/PublicNavbar';
import OverviewPage from './pages/OverviewPage';
import EndpointsPage from './pages/EndpointsPage';
import EventsPage from './pages/EventsPage';
import DeadLetterPage from './pages/DeadLetterPage';
import WorkersPage from './pages/WorkersPage';
import AnalyticsPage from './pages/AnalyticsPage';
import SettingsPage from './pages/SettingsPage';
import LandingPage from './pages/LandingPage';
import DocsPage from './pages/DocsPage';
import AuthPage from './pages/AuthPage';
import { getSocket } from './realtime/socketClient';
import { fetchCurrentUser, logoutUser } from './api/authApi';

const PAGES = {
  overview: OverviewPage,
  endpoints: EndpointsPage,
  events: EventsPage,
  dlq: DeadLetterPage,
  workers: WorkersPage,
  analytics: AnalyticsPage,
  settings: SettingsPage,
  docs: DocsPage,
};

function resolvePublicView(pathname) {
  if (pathname === '/docs') return 'docs';
  if (pathname === '/login') return 'auth';
  return 'landing';
}

function resolveDashboardPage(pathname) {
  const slug = pathname.replace(/^\//, '');
  return PAGES[slug] ? slug : 'overview';
}

export default function App() {
  const [activePage, setActivePage] = useState(() =>
    resolveDashboardPage(window.location.pathname)
  );
  const [publicView, setPublicView] = useState(() =>
    resolvePublicView(window.location.pathname)
  );
  const [refreshTick, setRefreshTick] = useState(0);
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  const navigatePublic = (view) => {
    const targetPath = view === 'docs' ? '/docs' : view === 'auth' ? '/login' : '/';
    if (window.location.pathname !== targetPath || window.location.hash) {
      window.history.pushState({}, '', targetPath);
    }
    setPublicView(view);
  };

  const navigateDashboard = (page) => {
    const targetPath = `/${page}`;
    if (window.location.pathname !== targetPath || window.location.hash) {
      window.history.pushState({}, '', targetPath);
    }
    setActivePage(page);
  };

  useEffect(() => {
    const onPopState = () => {
      setPublicView(resolvePublicView(window.location.pathname));
      setActivePage(resolveDashboardPage(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('rw_token');
    if (!token) {
      setAuthChecking(false);
      return;
    }
    fetchCurrentUser()
      .then((u) => {
        setUser(u);
        if (window.location.pathname === '/login' || window.location.pathname === '/') {
          window.history.replaceState({}, '', '/overview');
          setActivePage('overview');
        }
      })
      .catch(() => {
        localStorage.removeItem('rw_token');
        localStorage.removeItem('rw_refresh_token');
      })
      .finally(() => setAuthChecking(false));
  }, []);

  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      navigatePublic('auth');
    };
    window.addEventListener('rw:auth-expired', onExpired);
    return () => window.removeEventListener('rw:auth-expired', onExpired);
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    const socket = getSocket();
    const bump = () => setRefreshTick((t) => t + 1);

    socket.on('event:ingested', bump);
    socket.on('event:delivered', bump);
    socket.on('event:retrying', bump);
    socket.on('event:dead', bump);
    socket.on('event:replayed', bump);
    socket.on('dlq:replayed_all', bump);

    return () => {
      socket.off('event:ingested', bump);
      socket.off('event:delivered', bump);
      socket.off('event:retrying', bump);
      socket.off('event:dead', bump);
      socket.off('event:replayed', bump);
      socket.off('dlq:replayed_all', bump);
    };
  }, [user]);

  async function handleLogout() {
    const rt = localStorage.getItem('rw_refresh_token');
    await logoutUser(rt).catch(() => {});
    localStorage.removeItem('rw_token');
    localStorage.removeItem('rw_refresh_token');
    setUser(null);
    navigatePublic('landing');
  }

  function handleAuthenticated(authenticatedUser) {
    setUser(authenticatedUser);
    navigateDashboard('overview');
  }

  if (authChecking) {
    return <div style={{ padding: 40 }}>Loading RelayWatch...</div>;
  }

  if (!user) {
    return (
      <div className="public-shell">
        {publicView !== 'auth' && (
          <PublicNavbar activeView={publicView} onNavigate={navigatePublic} />
        )}
        {publicView === 'landing' && <LandingPage onNavigate={navigatePublic} />}
        {publicView === 'docs' && <DocsPage onNavigate={navigatePublic} />}
        {publicView === 'auth' && (
          <AuthPage
            onAuthenticated={handleAuthenticated}
            onBack={() => navigatePublic('landing')}
          />
        )}
      </div>
    );
  }

  const PageComponent = PAGES[activePage] || OverviewPage;

  return (
    <div className="app-shell">
      <Sidebar activePage={activePage} onNavigate={navigateDashboard} user={user} onLogout={handleLogout} />
      <main className="main-content">
        <PageComponent refreshTick={refreshTick} user={user} />
      </main>
    </div>
  );
}
