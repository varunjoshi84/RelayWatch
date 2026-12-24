import { useState } from 'react';
import logoSvg from '../assets/logo.svg';
import { loginUser, registerUser } from '../api/authApi';

export default function AuthPage({ onAuthenticated, onBack }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('developer');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
    setName('');
    setEmail('');
    setPassword('');
  }

  function fillDemoAccount() {
    setMode('login');
    setError('');
    setEmail('demo@relaywatch.dev');
    setPassword('demo12345');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await loginUser({ email, password })
          : await registerUser({ name, email, password, role });

      localStorage.setItem('rw_token', res.token);
      localStorage.setItem('rw_refresh_token', res.refreshToken);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err.response?.data?.error || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#ffffff',
        padding: 20,
        position: 'relative',
      }}
    >
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to home"
          style={{
            position: 'absolute',
            top: 24,
            left: 32,
            width: 40,
            height: 40,
            borderRadius: 8,
            background: '#000000',
            color: '#ffffff',
            border: 'none',
            fontSize: 18,
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          ←
        </button>
      )}
      <div className="modal-panel" style={{ maxWidth: 420 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <img src={logoSvg} alt="RelayWatch" style={{ width: 32, height: 32, borderRadius: 7 }} />
          <span style={{ fontSize: 20, fontWeight: 700 }}>RelayWatch</span>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          <button
            type="button"
            className={`btn ${mode === 'login' ? 'btn-yellow' : 'btn-outline'}`}
            style={{ flex: 1 }}
            onClick={() => switchMode('login')}
          >
            Sign in
          </button>
          <button
            type="button"
            className={`btn ${mode === 'register' ? 'btn-yellow' : 'btn-outline'}`}
            style={{ flex: 1 }}
            onClick={() => switchMode('register')}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>Name</label>
                <input
                  className="input-box"
                  style={{ width: '100%' }}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jane Doe"
                  required
                />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>Role</label>
                <select
                  className="input-box"
                  style={{ width: '100%' }}
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="developer">Developer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </>
          )}

          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>Email</label>
            <input
              type="email"
              className="input-box"
              style={{ width: '100%' }}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div style={{ marginBottom: 18 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>Password</label>
            <input
              type="password"
              className="input-box"
              style={{ width: '100%' }}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          {error && <p style={{ color: '#b91c1c', marginBottom: 12, fontSize: 13 }}>{error}</p>}

          <button type="submit" className="btn btn-yellow btn-full" disabled={loading}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign in to dashboard' : 'Create account'}
          </button>

          {mode === 'login' && (
            <button
              type="button"
              className="btn btn-outline btn-full"
              style={{ marginTop: 10 }}
              onClick={fillDemoAccount}
            >
              Use demo account (developer)
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
