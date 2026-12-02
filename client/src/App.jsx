
import { useState } from 'react';
import AuthPanel from './components/AuthPanel';
import TasksTab from './components/TasksTab';
import FamilyTab from './components/FamilyTab';
import HealthTab from './components/HealthTab';
import { getToken } from './api/http';

export default function App() {
  const [user, setUser] = useState(null);
  const [hasToken, setHasToken] = useState(Boolean(getToken()));
  const [activeTab, setActiveTab] = useState('tasks');

  const isAuthenticated = Boolean(user || hasToken);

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

      <AuthPanel
        user={user}
        onAuthSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          setHasToken(true);
        }}
        onLogout={() => {
          setUser(null);
          setHasToken(false);
        }}
      />

      {isAuthenticated && (
        <>
          {activeTab === 'tasks' && <TasksTab />}
          {activeTab === 'family' && <FamilyTab />}
          {activeTab === 'health' && <HealthTab />}
        </>
      )}
    </div>
  );
}