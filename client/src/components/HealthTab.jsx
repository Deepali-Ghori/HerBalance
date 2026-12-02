import { useEffect, useState } from 'react';
import { apiRequest } from '../api/http';

const SYMPTOM_OPTIONS = ['cramps', 'fatigue', 'headache', 'bloating', 'backache'];

export default function HealthTab() {
  const [logs, setLogs] = useState([]);
  const [totalMeTime, setTotalMeTime] = useState(0);
  const [awarenessNotes, setAwarenessNotes] = useState([]);
  const [periodPlan, setPeriodPlan] = useState(null);
  const [backupResult, setBackupResult] = useState(null);
  const [disclaimer, setDisclaimer] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    date: '2026-12-03',
    sleepHours: 7.5,
    meTimeMinutes: 60,
    stressLevel: 3,
    mood: 'calm',
    isOnPeriod: false,
    flowIntensity: 'none',
    periodSymptoms: [],
    notes: '',
  });
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const loadLogs = async () => {
    setError('');
    try {
      const data = await apiRequest('/health?days=14');
      setLogs(data.logs || []);
      setTotalMeTime(data.totalMeTimeMinutes || 0);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const toggleSymptom = (symptom) => {
    setForm((prev) => {
      const exists = prev.periodSymptoms.includes(symptom);
      return {
        ...prev,
        periodSymptoms: exists
          ? prev.periodSymptoms.filter((s) => s !== symptom)
          : [...prev.periodSymptoms, symptom],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    const payload = {
      ...form,
      sleepHours: Number(form.sleepHours),
      meTimeMinutes: Number(form.meTimeMinutes),
      stressLevel: Number(form.stressLevel),
      flowIntensity: form.isOnPeriod ? (form.flowIntensity === 'none' ? 'moderate' : form.flowIntensity) : 'none',
      periodSymptoms: form.isOnPeriod ? form.periodSymptoms : [],
    };

    try {
      const res = editingId
        ? await apiRequest(`/health/${editingId}`, { method: 'PUT', body: payload })
        : await apiRequest('/health', { method: 'POST', body: payload });

      setAwarenessNotes(res.awarenessNotes || []);
      setPeriodPlan(res.periodBackupPlan || null);
      if (res.disclaimer) setDisclaimer(res.disclaimer);
      setEditingId(null);
      setStatusMsg(editingId ? 'Health log updated' : 'Health log saved');
      await loadLogs();
    } catch (err) {
      setError(err.message);
    }
  };

  const triggerScheduleBackup = async (apply) => {
    setError('');
    setStatusMsg('');
    try {
      const res = await apiRequest('/health/period-backup-plan', {
        method: 'POST',
        body: { date: form.date, apply },
      });
      setBackupResult(res);
      if (apply) {
        setStatusMsg(`Moved ${res.deferredCount} flexible task(s) to tomorrow for rest.`);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const startEdit = (log) => {
    setEditingId(log._id);
    setForm({
      date: log.date || '2026-12-03',
      sleepHours: log.sleepHours ?? 7.5,
      meTimeMinutes: log.meTimeMinutes ?? 60,
      stressLevel: log.stressLevel ?? 3,
      mood: log.mood || 'calm',
      isOnPeriod: Boolean(log.isOnPeriod),
      flowIntensity: log.flowIntensity || 'none',
      periodSymptoms: log.periodSymptoms || [],
      notes: log.notes || '',
    });
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      await apiRequest(`/health/${id}`, { method: 'DELETE' });
      if (editingId === id) setEditingId(null);
      setStatusMsg('Health log deleted');
      await loadLogs();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="stack">
      <div className="card">
        <strong>Total Me-Time (last 14 logs):</strong> {totalMeTime} minutes
        {disclaimer && <p className="muted">{disclaimer}</p>}
      </div>

      {error && <p className="error">{error}</p>}
      {statusMsg && <p className="success">{statusMsg}</p>}

      {awarenessNotes.length > 0 && (
        <div className="card">
          <h4>Awareness Notes</h4>
          <ul>
            {awarenessNotes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      {periodPlan && (
        <div className="card stack">
          <h4>Period Comfort & Backup Plan ({periodPlan.severity.replaceAll('_', ' ')})</h4>
          <ul>
            {periodPlan.actions.map((act, idx) => (
              <li key={idx}>{act}</li>
            ))}
          </ul>
          <div className="row wrap">
            <button type="button" onClick={() => triggerScheduleBackup(false)}>
              Preview Lightened Schedule
            </button>
            <button type="button" onClick={() => triggerScheduleBackup(true)}>
              Defer Flexible Tasks to Tomorrow
            </button>
          </div>
          {backupResult && (
            <p className="muted">
              {backupResult.applied ? 'Applied:' : 'Preview:'} {backupResult.deferredCount} flexible
              task(s) shifted to tomorrow; {backupResult.kept?.length || 0} high-priority/fixed
              task(s) kept.
            </p>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card stack">
        <h3>{editingId ? 'Edit Health Log' : 'Log / Upsert Health & Period Check-In'}</h3>

        <div className="row wrap">
          <label className="stack" style={{ gap: 4 }}>
            <span>Date</span>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              required
            />
          </label>

          <label className="stack" style={{ gap: 4 }}>
            <span>Sleep (hrs)</span>
            <input
              type="number"
              step="0.5"
              min="0"
              max="24"
              value={form.sleepHours}
              onChange={(e) => setForm({ ...form, sleepHours: e.target.value })}
            />
          </label>

          <label className="stack" style={{ gap: 4 }}>
            <span>Me-Time (mins)</span>
            <input
              type="number"
              min="0"
              value={form.meTimeMinutes}
              onChange={(e) => setForm({ ...form, meTimeMinutes: e.target.value })}
            />
          </label>

          <label className="stack" style={{ gap: 4 }}>
            <span>Stress (1–10)</span>
            <input
              type="number"
              min="1"
              max="10"
              value={form.stressLevel}
              onChange={(e) => setForm({ ...form, stressLevel: e.target.value })}
            />
          </label>

          <label className="stack" style={{ gap: 4 }}>
            <span>Mood</span>
            <input
              placeholder="e.g. calm, tired"
              value={form.mood}
              onChange={(e) => setForm({ ...form, mood: e.target.value })}
            />
          </label>
        </div>

        {/* Period Check-In Row */}
        <div className="row wrap">
          <label>
            <input
              type="checkbox"
              checked={form.isOnPeriod}
              onChange={(e) =>
                setForm({
                  ...form,
                  isOnPeriod: e.target.checked,
                  flowIntensity: e.target.checked ? 'moderate' : 'none',
                })
              }
            />
            On Period Today
          </label>

          {form.isOnPeriod && (
            <>
              <label>
                Flow:
                <select
                  value={form.flowIntensity}
                  onChange={(e) => setForm({ ...form, flowIntensity: e.target.value })}
                >
                  <option value="light">Light</option>
                  <option value="moderate">Moderate</option>
                  <option value="heavy">Heavy</option>
                </select>
              </label>

              <div className="row wrap">
                {SYMPTOM_OPTIONS.map((sym) => (
                  <label key={sym}>
                    <input
                      type="checkbox"
                      checked={form.periodSymptoms.includes(sym)}
                      onChange={() => toggleSymptom(sym)}
                    />
                    {sym}
                  </label>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="row wrap">
          <input
            style={{ flex: 1 }}
            placeholder="Notes (e.g. cramps in morning, took warm tea)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          <button type="submit">{editingId ? 'Update Log' : 'Save Log'}</button>
          {editingId && (
            <button type="button" onClick={() => setEditingId(null)}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="card stack">
        <h3>Recent Health Logs ({logs.length})</h3>
        {logs.map((l) => (
          <div key={l._id} className="list-row">
            <div>
              <strong>{l.date}</strong> · Sleep: {l.sleepHours ?? '-'}h · Me-Time:{' '}
              {l.meTimeMinutes ?? 0}m · Stress: {l.stressLevel ?? '-'}
              {l.isOnPeriod && (
                <span className="badge">
                  Period ({l.flowIntensity})
                  {l.periodSymptoms?.length ? `: ${l.periodSymptoms.join(', ')}` : ''}
                </span>
              )}
              {l.notes && <div className="muted">{l.notes}</div>}
            </div>
            <div className="row">
              <button type="button" onClick={() => startEdit(l)}>
                Edit
              </button>
              <button type="button" onClick={() => handleDelete(l._id)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}