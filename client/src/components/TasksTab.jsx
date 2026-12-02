import { useEffect, useState } from 'react';
import { apiRequest } from '../api/http';

export default function TasksTab() {
  const [date, setDate] = useState('2026-12-02');
  const [tasks, setTasks] = useState([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  // Create task state
  const [newTask, setNewTask] = useState({
    title: '',
    category: 'office',
    priority: 'high',
    estimatedMinutes: 60,
    scheduledFor: '2026-12-02T10:00:00.000Z',
    isFlexible: true,
    notes: '',
  });

  // Auto-plan state (newline-separated: Title | category | priority | minutes)
  const [rawPlanInput, setRawPlanInput] = useState(
    'Submit Q4 Project Report | office | high | 90\nBuy weekly vegetables | household | medium | 45\nEvening yoga | health | medium | 30'
  );
  const [planPreview, setPlanPreview] = useState(null);

  // Smart reschedule state
  const [overrunTaskId, setOverrunTaskId] = useState('');
  const [extraMinutes, setExtraMinutes] = useState(60);
  const [reschedulePreview, setReschedulePreview] = useState(null);

  const loadTasks = async (targetDate = date) => {
    setError('');
    try {
      const data = await apiRequest(`/tasks?date=${encodeURIComponent(targetDate)}`);
      const list = data.tasks || [];
      setTasks(list);
      if (list.length > 0 && !overrunTaskId) {
        setOverrunTaskId(list[0]._id);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadTasks(date);
  }, [date]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    try {
      await apiRequest('/tasks', {
        method: 'POST',
        body: { ...newTask, estimatedMinutes: Number(newTask.estimatedMinutes) },
      });
      setNewTask((prev) => ({ ...prev, title: '', notes: '' }));
      setStatusMsg('Task created');
      await loadTasks(date);
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleComplete = async (task) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      await apiRequest(`/tasks/${task._id}`, {
        method: 'PUT',
        body: { status: nextStatus },
      });
      await loadTasks(date);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteTask = async (id) => {
    try {
      await apiRequest(`/tasks/${id}`, { method: 'DELETE' });
      await loadTasks(date);
    } catch (err) {
      setError(err.message);
    }
  };

  const parsePlanTasks = () =>
    rawPlanInput
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [title, category = 'personal', priority = 'medium', mins = '30'] = line
          .split('|')
          .map((s) => s.trim());
        return {
          title,
          category,
          priority,
          estimatedMinutes: Number(mins) || 30,
        };
      });

  const runAutoPlan = async (save) => {
    setError('');
    setStatusMsg('');
    try {
      const data = await apiRequest('/tasks/auto-plan', {
        method: 'POST',
        body: { date, save, tasks: parsePlanTasks() },
      });
      setPlanPreview(data);
      if (save) {
        setStatusMsg(`Saved ${data.planned?.length || 0} planned tasks`);
        await loadTasks(date);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const runSmartReschedule = async (apply) => {
    setError('');
    setStatusMsg('');
    try {
      const data = await apiRequest('/tasks/smart-reschedule', {
        method: 'POST',
        body: {
          overrunTaskId: overrunTaskId || undefined,
          extraMinutes: Number(extraMinutes),
          apply,
        },
      });
      setReschedulePreview(data);
      if (apply) {
        setStatusMsg('Smart reschedule applied');
        await loadTasks(date);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="stack">
      <div className="card row">
        <label>
          Schedule Date:{' '}
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button type="button" onClick={() => loadTasks(date)}>
          Refresh
        </button>
      </div>

      {error && <p className="error">{error}</p>}
      {statusMsg && <p className="success">{statusMsg}</p>}

      {/* Create Task */}
      <form onSubmit={handleCreateTask} className="card stack">
        <h3>Add Task</h3>
        <div className="row wrap">
          <input
            placeholder="Task title"
            value={newTask.title}
            onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
            required
          />
          <select
            value={newTask.category}
            onChange={(e) => setNewTask({ ...newTask, category: e.target.value })}
          >
            <option value="office">Office</option>
            <option value="household">Household</option>
            <option value="health">Health</option>
            <option value="personal">Personal</option>
          </select>
          <select
            value={newTask.priority}
            onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <input
            type="number"
            min="5"
            value={newTask.estimatedMinutes}
            onChange={(e) => setNewTask({ ...newTask, estimatedMinutes: e.target.value })}
            placeholder="Mins"
          />
          <input
            type="datetime-local"
            value={newTask.scheduledFor.slice(0, 16)}
            onChange={(e) =>
              setNewTask({
                ...newTask,
                scheduledFor: new Date(e.target.value).toISOString(),
              })
            }
            required
          />
          <button type="submit">Create</button>
        </div>
      </form>

      {/* Task List */}
      <div className="card stack">
        <h3>Scheduled Tasks ({tasks.length})</h3>
        {tasks.length === 0 ? (
          <p className="muted">No tasks for this date.</p>
        ) : (
          tasks.map((t) => (
            <div key={t._id} className="list-row">
              <div>
                <strong>{t.title}</strong>{' '}
                <span className="badge">
                  {t.category} · {t.priority} · {t.estimatedMinutes}m · {t.status}
                </span>
                <div className="muted">
                  {new Date(t.scheduledFor).toLocaleString()}
                </div>
              </div>
              <div className="row">
                <button type="button" onClick={() => toggleComplete(t)}>
                  {t.status === 'completed' ? 'Reopen' : 'Complete'}
                </button>
                <button type="button" onClick={() => handleDeleteTask(t._id)}>
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Auto-Planner */}
      <div className="card stack">
        <h3>Auto-Planner (One task per line: Title | category | priority | mins)</h3>
        <textarea
          rows={4}
          value={rawPlanInput}
          onChange={(e) => setRawPlanInput(e.target.value)}
        />
        <div className="row">
          <button type="button" onClick={() => runAutoPlan(false)}>
            Preview Auto-Plan
          </button>
          <button type="button" onClick={() => runAutoPlan(true)}>
            Save Planned Tasks
          </button>
        </div>
        {planPreview && (
          <pre className="json-box">{JSON.stringify(planPreview, null, 2)}</pre>
        )}
      </div>

      {/* Smart Reschedule */}
      <div className="card stack">
        <h3>Smart Reschedule (Overrun Handler)</h3>
        <div className="row wrap">
          <select
            value={overrunTaskId}
            onChange={(e) => setOverrunTaskId(e.target.value)}
          >
            <option value="">Select overrun task (optional)</option>
            {tasks.map((t) => (
              <option key={t._id} value={t._id}>
                {t.title} ({new Date(t.scheduledFor).toLocaleTimeString()})
              </option>
            ))}
          </select>
          <input
            type="number"
            min="5"
            value={extraMinutes}
            onChange={(e) => setExtraMinutes(e.target.value)}
            placeholder="Extra minutes"
          />
          <button type="button" onClick={() => runSmartReschedule(false)}>
            Preview Shift
          </button>
          <button type="button" onClick={() => runSmartReschedule(true)}>
            Apply Shift
          </button>
        </div>
        {reschedulePreview && (
          <pre className="json-box">{JSON.stringify(reschedulePreview, null, 2)}</pre>
        )}
      </div>
    </div>
  );
}