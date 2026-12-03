import { useEffect, useState } from 'react';
import { apiRequest } from '../api/http';

const getTodayDate = () => new Date().toISOString().slice(0, 10);

const INITIAL_FORM = {
  date: getTodayDate(),
  sleepHours: 7.5,
  meTimeMinutes: 60,
  stressLevel: 3,
  mood: 'calm',
  waterLiters: 2.0,
  dietQuality: 'balanced',
  dietNotes: '',
  notes: '',
};

export default function HealthTab({ user, onUnauthorized }) {
  const [logs, setLogs] = useState([]);
  const [totalMeTime, setTotalMeTime] = useState(0);
  const [totalWaterLiters, setTotalWaterLiters] = useState(0);
  const [awarenessNotes, setAwarenessNotes] = useState([]);
  const [dietChart, setDietChart] = useState(null);
  const [scheduleResult, setScheduleResult] = useState(null);
  const [disclaimer, setDisclaimer] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [loadingDiet, setLoadingDiet] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const loadLogs = async () => {
    setError('');
    try {
      const data = await apiRequest('/health?days=14');
      setLogs(data.logs || []);
      setTotalMeTime(data.totalMeTimeMinutes || 0);
      setTotalWaterLiters(data.totalWaterLiters || 0);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (!user) return;
    loadLogs();
  }, [user]);

  const fetchDailyDietChart = async () => {
    setError('');
    setLoadingDiet(true);
    try {
      const res = await apiRequest('/health/diet-chart', {
        method: 'POST',
        body: {
          waterLiters: Number(form.waterLiters),
          dietQuality: form.dietQuality,
          stressLevel: Number(form.stressLevel),
          sleepHours: Number(form.sleepHours),
          dietNotes: form.dietNotes,
        },
      });
      setDietChart(res.dietChart || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingDiet(false);
    }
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
      waterLiters: Number(form.waterLiters),
    };

    try {
      const res = editingId
        ? await apiRequest(`/health/${editingId}`, { method: 'PUT', body: payload })
        : await apiRequest('/health', { method: 'POST', body: payload });

      setAwarenessNotes(res.awarenessNotes || []);
      if (res.dietChart) setDietChart(res.dietChart);
      if (res.disclaimer) setDisclaimer(res.disclaimer);
      setEditingId(null);
      setForm({ ...INITIAL_FORM, date: getTodayDate() });
      setStatusMsg(editingId ? 'Health & diet log updated' : 'Health & diet log saved');
      await loadLogs();
    } catch (err) {
      setError(err.message);
    }
  };

  const triggerLightSchedule = async (apply) => {
    setError('');
    setStatusMsg('');
    try {
      const res = await apiRequest('/health/light-schedule-plan', {
        method: 'POST',
        body: { date: form.date, apply },
      });
      setScheduleResult(res);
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
      date: log.date || getTodayDate(),
      sleepHours: log.sleepHours ?? 7.5,
      meTimeMinutes: log.meTimeMinutes ?? 60,
      stressLevel: log.stressLevel ?? 3,
      mood: log.mood || 'calm',
      waterLiters: log.waterLiters ?? 2.0,
      dietQuality: log.dietQuality || 'balanced',
      dietNotes: log.dietNotes || '',
      notes: log.notes || '',
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm({ ...INITIAL_FORM, date: getTodayDate() });
  };

  const handleDelete = async (id) => {
    setError('');
    setStatusMsg('');
    try {
      await apiRequest(`/health/${id}`, { method: 'DELETE' });
      if (editingId === id) cancelEdit();
      setStatusMsg('Health log deleted');
      await loadLogs();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="stack">
      <div className="card row wrap between">
        <div>
          <strong>Total Me-Time (last 14 logs):</strong> {totalMeTime} mins
        </div>
        <div>
          <strong>Total Water (last 14 logs):</strong> {totalWaterLiters} L
        </div>
        {disclaimer && <p className="muted" style={{ width: '100%' }}>{disclaimer}</p>}
      </div>

      {error && <p className="error">{error}</p>}
      {statusMsg && <p className="success">{statusMsg}</p>}

      {awarenessNotes.length > 0 && (
        <div className="card">
          <h4>Wellness & Hydration Notes</h4>
          <ul>
            {awarenessNotes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      {dietChart && (
        <div className="card stack">
          <div className="row wrap between">
            <h4>Daily Diet & Hydration Plan</h4>
            <span className="badge">
              Water: {dietChart.waterLiters}L / {dietChart.targetWaterLiters}L ({dietChart.hydrationStatus})
            </span>
          </div>

          <ul>
            {(dietChart.meals || []).map((m, idx) => (
              <li key={idx}>
                <strong>{m.slot}:</strong> {m.suggestion}
              </li>
            ))}
          </ul>

          {dietChart.hydrationTips?.length > 0 && (
            <>
              <h5>Hydration & Energy Tips</h5>
              <ul>
                {dietChart.hydrationTips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </>
          )}

          <div className="row wrap">
            <button type="button" onClick={() => triggerLightSchedule(false)}>
              Preview Lightened Schedule
            </button>
            <button type="button" onClick={() => triggerLightSchedule(true)}>
              Defer Flexible Tasks to Tomorrow
            </button>
          </div>

          {scheduleResult && (
            <p className="muted">
              {scheduleResult.applied ? 'Applied:' : 'Preview:'} {scheduleResult.deferredCount} flexible
              task(s) shifted to tomorrow; {scheduleResult.kept?.length || 0} high-priority/fixed
              task(s) kept.
            </p>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card stack">
        <h3>{editingId ? 'Edit Health & Diet Log' : 'Daily Health, Diet & Water Check-In'}</h3>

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
              placeholder="e.g. calm, energetic, tired"
              value={form.mood}
              onChange={(e) => setForm({ ...form, mood: e.target.value })}
            />
          </label>
        </div>

        {/* Water Level & Diet Row */}
        <div className="row wrap">
          <label className="stack" style={{ gap: 4 }}>
            <span>Water Intake (Liters)</span>
            <input
              type="number"
              step="0.25"
              min="0"
              max="15"
              value={form.waterLiters}
              onChange={(e) => setForm({ ...form, waterLiters: e.target.value })}
            />
          </label>

          <label className="stack" style={{ gap: 4 }}>
            <span>Diet Quality Today</span>
            <select
              value={form.dietQuality}
              onChange={(e) => setForm({ ...form, dietQuality: e.target.value })}
            >
              <option value="balanced">Balanced Home-Cooked</option>
              <option value="light">Light / Simple Meals</option>
              <option value="heavy">Heavy / Oily</option>
              <option value="processed">Outside / Junk Food</option>
              <option value="skipped_meals">Skipped Meals</option>
            </select>
          </label>

          <label className="stack" style={{ gap: 4, flex: 1 }}>
            <span>What did you eat / dietary preference?</span>
            <input
              placeholder="e.g. vegetarian, oats breakfast, dal-roti lunch"
              value={form.dietNotes}
              onChange={(e) => setForm({ ...form, dietNotes: e.target.value })}
            />
          </label>
        </div>

        <div className="row wrap">
          <input
            style={{ flex: 1 }}
            placeholder="General notes (e.g. felt energetic after morning walk)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          <button type="button" onClick={fetchDailyDietChart} disabled={loadingDiet}>
            {loadingDiet ? 'Generating...' : 'Get Diet Chart'}
          </button>
          <button type="submit">{editingId ? 'Update Log' : 'Save Log'}</button>
          {editingId && (
            <button type="button" onClick={cancelEdit}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="card stack">
        <h3>Recent Health & Diet Logs ({logs.length})</h3>
        {logs.map((l) => (
          <div key={l._id} className="list-row">
            <div>
              <strong>{l.date}</strong> · Sleep: {l.sleepHours ?? '-'}h · Me-Time:{' '}
              {l.meTimeMinutes ?? 0}m · Stress: {l.stressLevel ?? '-'} · Water:{' '}
              {l.waterLiters ?? 0}L
              {l.dietQuality && (
                <span className="badge">Diet: {l.dietQuality.replaceAll('_', ' ')}</span>
              )}
              {l.dietNotes && <div className="muted">Meals: {l.dietNotes}</div>}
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