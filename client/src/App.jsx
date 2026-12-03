import { useEffect, useState } from 'react';
import AuthPanel from './components/AuthPanel';
import TasksTab from './components/TasksTab';
import FamilyTab from './components/FamilyTab';
import HealthTab from './components/HealthTab';
import { apiRequest, getToken, setToken } from './api/http';

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(Boolean(getToken()));
  const [activeTab, setActiveTab] = useState('tasks');

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }

    let cancelled = false;
    apiRequest('/auth/profile')
      .then((data) => {
        if (!cancelled && data?.user) {
          setUser(data.user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setAuthChecking(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const isAuthenticated = Boolean(user);

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setActiveTab('tasks');
  };

  return (
    <div className="container stack">
      <header className="row between">
        <h2>HerBalance</h2>
        {isAuthenticated && (
          <nav className="row">
            <button
              type="button"
              onClick={() => setActiveTab('tasks')}
              disabled={activeTab === 'tasks'}
            >
              Tasks & Planner
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('family')}
              disabled={activeTab === 'family'}
            >
              Household & Groceries
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('health')}
              disabled={activeTab === 'health'}
            >
              Health & Me-Time
            </button>
          </nav>
        )}
      </header>

      {authChecking ? (
        <div className="card">Checking session...</div>
      ) : (
        <AuthPanel
          user={user}
          onAuthSuccess={(loggedInUser) => {
            setUser(loggedInUser);
            setActiveTab('tasks');
          }}
          onLogout={handleLogout}
        />
      )}

      {!authChecking && isAuthenticated && (
        <>
          {activeTab === 'tasks' && <TasksTab user={user} onUnauthorized={handleLogout} />}
          {activeTab === 'family' && <FamilyTab user={user} onUnauthorized={handleLogout} />}
          {activeTab === 'health' && <HealthTab user={user} onUnauthorized={handleLogout} />}
        </>
      )}
    </div>
  );
}