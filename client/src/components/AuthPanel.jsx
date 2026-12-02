import { useState } from 'react';
import { apiRequest, setToken } from '../api/http';

export default function AuthPanel({ user, onAuthSuccess, onLogout }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    lifestyle: 'working_professional',
    preferredLanguage: 'en',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
      const payload =
        mode === 'register'
          ? form
          : { email: form.email, password: form.password };

      const data = await apiRequest(endpoint, { method: 'POST', body: payload });
      setToken(data.token);
      onAuthSuccess(data.user, data.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (user) {
    return (
      <div className="card auth-bar">
        <div>
          <strong>{user.name}</strong> <span>({user.email})</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setToken(null);
            onLogout();
          }}
        >
          Logout
        </button>
      </div>
    );
  }

  return (
    <div className="card auth-box">
      <div className="tabs">
        <button type="button" onClick={() => setMode('login')} disabled={mode === 'login'}>
          Login
        </button>
        <button type="button" onClick={() => setMode('register')} disabled={mode === 'register'}>
          Register
        </button>
      </div>

      <form onSubmit={handleSubmit} className="stack">
        {mode === 'register' && (
          <input
            name="name"
            placeholder="Full name"
            value={form.name}
            onChange={handleChange}
            required
          />
        )}
        <input
          name="email"
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={handleChange}
          required
        />
        <input
          name="password"
          type="password"
          placeholder="Password (8+ chars, number & special char)"
          value={form.password}
          onChange={handleChange}
          required
        />
        {mode === 'register' && (
          <>
            <select name="lifestyle" value={form.lifestyle} onChange={handleChange}>
              <option value="working_professional">Working Professional</option>
              <option value="homemaker">Homemaker</option>
              <option value="student">Student</option>
              <option value="hybrid">Hybrid</option>
            </select>
            <select name="preferredLanguage" value={form.preferredLanguage} onChange={handleChange}>
              <option value="en">English</option>
              <option value="hi">Hindi</option>
            </select>
          </>
        )}
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? 'Please wait...' : mode === 'register' ? 'Create Account' : 'Sign In'}
        </button>
      </form>
    </div>
  );
}