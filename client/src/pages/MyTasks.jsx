
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./MyTasks.css";

const API_URL = "http://localhost:5000/api/planner";

function getTaskTitle(event) {
  return (
    event.title ||
    event.name ||
    event.taskName ||
    event.mealName ||
    "Untitled activity"
  );
}

function getTaskTime(event) {
  const start = event.startTime || event.start || event.time;
  const end = event.endTime || event.end;

  if (start && end) return `${start} – ${end}`;
  if (start) return start;
  return "";
}

function formatDate(date) {
  if (!date) return "";

  const value = String(date).slice(0, 10);
  const parts = value.split("-");

  if (parts.length === 3) {
    const localDate = new Date(
      Number(parts[0]),
      Number(parts[1]) - 1,
      Number(parts[2])
    );

    return localDate.toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "short",
    });
  }

  return String(date);
}

function dateInputValue(date) {
  if (!date) return "";

  const value = String(date).slice(0, 10);

  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value
    : "";
}

function getWellnessItems(wellness) {
  if (!wellness) return [];

  if (Array.isArray(wellness)) return wellness;

  if (Array.isArray(wellness.priorities)) {
    return wellness.priorities;
  }

  if (Array.isArray(wellness.focus)) {
    return wellness.focus;
  }

  if (Array.isArray(wellness.items)) {
    return wellness.items;
  }

  if (Array.isArray(wellness.recommendations)) {
    return wellness.recommendations;
  }

  return [];
}

function getWellnessTitle(item) {
  return (
    item.title ||
    item.name ||
    item.heading ||
    "Wellness priority"
  );
}

function getWellnessDescription(item) {
  return (
    item.description ||
    item.reason ||
    item.message ||
    item.recommendation ||
    item.action ||
    ""
  );
}

function MyTasks() {
  const [activePlan, setActivePlan] = useState("today");

  const [plans, setPlans] = useState({
    today: null,
    weekly: null,
  });

  const [addressedWellnessIds, setAddressedWellnessIds] = useState([]);

  const [loading, setLoading] = useState(true);
  const [updatingTask, setUpdatingTask] = useState(null);
  const [updatingWellness, setUpdatingWellness] = useState(null);
  const [updatingPostponed, setUpdatingPostponed] = useState(null);

  const [rescheduleValues, setRescheduleValues] = useState({});
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const token = localStorage.getItem("herbalanceToken");

  // ---------------- LOAD PLANS ----------------

  async function loadPlans(showLoading = true) {
    if (!token) {
      setError("Please log in to view your tasks.");
      setLoading(false);
      return;
    }

    if (showLoading) setLoading(true);

    setError("");

    try {
      const [todayResponse, weeklyResponse] = await Promise.all([
        fetch(`${API_URL}/today`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),

        fetch(`${API_URL}/weekly`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
      ]);

      const todayData = await todayResponse.json();
      const weeklyData = await weeklyResponse.json();

      if (
        todayResponse.status === 401 ||
        weeklyResponse.status === 401
      ) {
        throw new Error(
          "Your login session has expired. Please log in again."
        );
      }

      if (!todayResponse.ok && !weeklyResponse.ok) {
        throw new Error("Could not load your saved plans.");
      }

      setPlans({
        today: todayResponse.ok ? todayData.plan : null,
        weekly: weeklyResponse.ok ? weeklyData.plan : null,
      });

      const sharedIds = [
        ...(todayData.addressedWellnessIds || []),
        ...(weeklyData.addressedWellnessIds || []),
      ];

      setAddressedWellnessIds([...new Set(sharedIds)]);
    } catch (err) {
      setError(
        err.message || "Something went wrong while loading tasks."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPlans();
  }, []);

  // ---------------- TASK COMPLETION ----------------

  async function toggleTask(planType, task, completed) {
    if (!task.id) {
      setError("This activity does not have a valid ID.");
      return;
    }

    const taskKey = `${planType}-${task.id}`;

    setUpdatingTask(taskKey);
    setError("");
    setSuccessMessage("");

    try {
      const response = await fetch(
        `${API_URL}/${planType}/tasks/${encodeURIComponent(
          task.id
        )}/toggle`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ completed }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Could not update this activity."
        );
      }

      setPlans((previous) => ({
        ...previous,
        [planType]: {
          ...previous[planType],
          completedTaskIds: data.completedTaskIds || [],
        },
      }));
    } catch (err) {
      setError(err.message || "Could not update this activity.");
    } finally {
      setUpdatingTask(null);
    }
  }

  // ---------------- WELLNESS FOCUS ----------------

  async function toggleWellness(item, addressed) {
    const wellnessId = item.id;

    if (!wellnessId) {
      setError("This wellness priority does not have a valid ID.");
      return;
    }

    setUpdatingWellness(wellnessId);
    setError("");
    setSuccessMessage("");

    try {
      const response = await fetch(
        `${API_URL}/wellness/${encodeURIComponent(
          wellnessId
        )}/toggle`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ addressed }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Could not update wellness priority."
        );
      }

      setAddressedWellnessIds(data.addressedWellnessIds || []);
    } catch (err) {
      setError(err.message || "Could not update wellness priority.");
    } finally {
      setUpdatingWellness(null);
    }
  }

  // ---------------- WELLNESS DATA ----------------

  const wellnessMap = new Map();

  ["today", "weekly"].forEach((planType) => {
    const items = getWellnessItems(plans[planType]?.wellness);

    items.forEach((item, index) => {
      const id =
        item.id ||
        item.title ||
        item.name ||
        `wellness-${index}`;

      if (!wellnessMap.has(id)) {
        wellnessMap.set(id, {
          ...item,
          id: String(id),
        });
      }
    });
  });

  const wellnessItems = Array.from(wellnessMap.values());

  const activeWellness = wellnessItems.filter(
    (item) => !addressedWellnessIds.includes(item.id)
  );

  const completedWellness = wellnessItems.filter(
    (item) => addressedWellnessIds.includes(item.id)
  );

  // ---------------- CURRENT PLAN ----------------

  const currentPlan = plans[activePlan];

  const daySections = (currentPlan?.timetable || []).map(
    (day, index) => {
      const events = (day.events || []).filter((event) =>
        ["task", "meal"].includes(event.type)
      );

      const completedIds = currentPlan?.completedTaskIds || [];

      return {
        key: day.date || `day-${index}`,
        date: day.date,
        label:
          day.day ||
          formatDate(day.date) ||
          `Day ${index + 1}`,

        pending: events.filter(
          (event) => !completedIds.includes(event.id)
        ),

        completed: events.filter(
          (event) => completedIds.includes(event.id)
        ),
      };
    }
  );

  const totalPending = daySections.reduce(
    (total, day) => total + day.pending.length,
    0
  );

  const totalCompleted = daySections.reduce(
    (total, day) => total + day.completed.length,
    0
  );

  const postponedTasks = currentPlan?.postponedTasks || [];

  // ---------------- WELLNESS CARD ----------------

  function renderWellness(item, addressed) {
    return (
      <div
        className={`wellness-card ${
          addressed ? "wellness-addressed" : ""
        }`}
        key={item.id}
      >
        <div className="wellness-information">
          <h4>{getWellnessTitle(item)}</h4>

          {getWellnessDescription(item) && (
            <p>{getWellnessDescription(item)}</p>
          )}
        </div>

        <button
          className={
            addressed
              ? "wellness-reactivate-button"
              : "wellness-address-button"
          }
          disabled={updatingWellness === item.id}
          onClick={() => toggleWellness(item, !addressed)}
        >
          {updatingWellness === item.id
            ? "Updating..."
            : addressed
            ? "Reactivate"
            : "Mark as Addressed"}
        </button>
      </div>
    );
  }

  // ---------------- RESCHEDULE INPUT ----------------

  function updateRescheduleValue(taskId, field, value) {
    setRescheduleValues((previous) => ({
      ...previous,
      [taskId]: {
        ...previous[taskId],
        [field]: value,
      },
    }));
  }

  // ---------------- DISMISS POSTPONED TASK ----------------

  async function dismissPostponedTask(task) {
    const taskId = task.id || task._id;

    if (!taskId) {
      setError("This postponed task does not have a valid ID.");
      return;
    }

    const taskKey = `${activePlan}-${taskId}`;

    setUpdatingPostponed(taskKey);
    setError("");
    setSuccessMessage("");

    try {
      const response = await fetch(
        `${API_URL}/${activePlan}/postponed/${encodeURIComponent(
          taskId
        )}/dismiss`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Could not dismiss this task."
        );
      }

      setSuccessMessage("Postponed task dismissed successfully.");
      await loadPlans(false);
    } catch (err) {
      setError(err.message || "Could not dismiss this task.");
    } finally {
      setUpdatingPostponed(null);
    }
  }

  // ---------------- RESCHEDULE POSTPONED TASK ----------------

  async function reschedulePostponedTask(task) {
    const taskId = task.id || task._id;

    if (!taskId) {
      setError("This postponed task does not have a valid ID.");
      return;
    }

    const values = rescheduleValues[taskId] || {};

    if (!values.date || !values.startTime) {
      setError("Please select both a date and a start time.");
      return;
    }

    const taskKey = `${activePlan}-${taskId}`;

    setUpdatingPostponed(taskKey);
    setError("");
    setSuccessMessage("");

    try {
      const response = await fetch(
        `${API_URL}/${activePlan}/postponed/${encodeURIComponent(
          taskId
        )}/reschedule`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            date: values.date,
            startTime: values.startTime,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Could not reschedule this task."
        );
      }

      setSuccessMessage(
        `${getTaskTitle(task)} has been added to your timetable.`
      );

      setRescheduleValues((previous) => {
        const updated = { ...previous };
        delete updated[taskId];
        return updated;
      });

      await loadPlans(false);
    } catch (err) {
      setError(err.message || "Could not reschedule this task.");
    } finally {
      setUpdatingPostponed(null);
    }
  }

  // ---------------- TASK CARD ----------------

  function renderTask(task, completed) {
    const taskKey = `${activePlan}-${task.id}`;

    return (
      <div
        className={`task-card ${
          completed ? "task-completed" : ""
        }`}
        key={task.id}
      >
        <label className="task-checkbox">
          <input
            type="checkbox"
            checked={completed}
            disabled={updatingTask === taskKey}
            onChange={(e) =>
              toggleTask(activePlan, task, e.target.checked)
            }
          />

          <span className="custom-check"></span>
        </label>

        <div className="task-information">
          <h4>{getTaskTitle(task)}</h4>

          <div className="task-meta">
            {getTaskTime(task) && (
              <span>{getTaskTime(task)}</span>
            )}

            {task.category && <span>{task.category}</span>}

            {task.type === "meal" && <span>Diet</span>}
          </div>
        </div>

        <span className="task-type">
          {task.type === "meal" ? "🍎" : "✓"}
        </span>
      </div>
    );
  }

  // ---------------- PAGE ----------------

  return (
    <div className="my-tasks-page">
      <header className="tasks-header">
        <div>
          <p className="tasks-eyebrow">
            HERBALANCE · MY TASKS
          </p>

          <h1>Your progress, one task at a time.</h1>

          <p className="tasks-subtitle">
            Keep track of your responsibilities and
            well-being activities.
          </p>
        </div>

        <Link to="/planner" className="create-plan-button">
          + Create a Plan
        </Link>
      </header>

      {error && <div className="tasks-error">{error}</div>}

      {successMessage && (
        <div className="tasks-success">
          {successMessage}
        </div>
      )}

      {loading ? (
        <div className="tasks-empty">
          Loading your tasks...
        </div>
      ) : (
        <>
          {/* WELLNESS FOCUS */}

          <section className="wellness-focus-section">
            <div className="section-heading">
              <p className="tasks-eyebrow">
                HERBALANCE · YOUR WELL-BEING
              </p>

              <h2>Your Wellness Focus</h2>

              <p>
                Small steps towards taking better care
                of yourself.
              </p>
            </div>

            <div className="wellness-group">
              <h3>
                Focus on These ({activeWellness.length})
              </h3>

              {activeWellness.length > 0 ? (
                activeWellness.map((item) =>
                  renderWellness(item, false)
                )
              ) : (
                <p className="no-tasks">
                  No active wellness priorities right now.
                  Keep taking care of yourself!
                </p>
              )}
            </div>

            <div className="wellness-group addressed-wellness-group">
              <h3>
                Addressed ({completedWellness.length})
              </h3>

              {completedWellness.length > 0 ? (
                completedWellness.map((item) =>
                  renderWellness(item, true)
                )
              ) : (
                <p className="no-tasks">
                  Priorities you mark as addressed will
                  appear here.
                </p>
              )}
            </div>
          </section>

          {/* PLAN TABS */}

          <div className="plan-tabs">
            <button
              className={activePlan === "today" ? "active" : ""}
              onClick={() => {
                setActivePlan("today");
                setError("");
                setSuccessMessage("");
              }}
            >
              Today
            </button>

            <button
              className={activePlan === "weekly" ? "active" : ""}
              onClick={() => {
                setActivePlan("weekly");
                setError("");
                setSuccessMessage("");
              }}
            >
              Weekly Plan
            </button>
          </div>

          {/* SCHEDULE */}

          {!currentPlan ? (
            <div className="tasks-empty">
              <h2>
                No {activePlan === "today" ? "Today" : "Weekly"} Plan Yet
              </h2>

              <p>
                Generate your plan first. Your tasks and
                diet activities will appear here.
              </p>

              <Link to="/planner" className="create-plan-button">
                Go to Planner
              </Link>
            </div>
          ) : (
            <>
              <div className="task-summary">
                <div>
                  <span>Pending</span>
                  <strong>{totalPending}</strong>
                </div>

                <div>
                  <span>Completed</span>
                  <strong>{totalCompleted}</strong>
                </div>
              </div>

              {daySections.map((day) => (
                <section
                  className="task-day-section"
                  key={day.key}
                >
                  <h2>{day.label}</h2>

                  <div className="task-group">
                    <h3>
                      Pending Tasks ({day.pending.length})
                    </h3>

                    {day.pending.length > 0 ? (
                      day.pending.map((task) =>
                        renderTask(task, false)
                      )
                    ) : (
                      <p className="no-tasks">
                        No pending activities. Well done!
                      </p>
                    )}
                  </div>

                  <div className="task-group completed-group">
                    <h3>
                      Completed ({day.completed.length})
                    </h3>

                    {day.completed.length > 0 ? (
                      day.completed.map((task) =>
                        renderTask(task, true)
                      )
                    ) : (
                      <p className="no-tasks">
                        Your completed activities will
                        appear here.
                      </p>
                    )}
                  </div>
                </section>
              ))}
            </>
          )}

          {/* POSTPONED TASKS */}

          <section className="postponed-section">
            <div className="section-heading">
              <p className="tasks-eyebrow">
                HERBALANCE · FLEXIBLE PLANNING
              </p>

              <h2>Tasks to Plan Later</h2>

              <p>
                These activities could not fit into your
                current timetable. You can choose when
                to complete them.
              </p>
            </div>

            {postponedTasks.length > 0 ? (
              <div className="postponed-list">
                {postponedTasks.map((task, index) => {
                  const taskId = task.id || task._id;
                  const taskKey = `${activePlan}-${taskId}`;
                  const values = rescheduleValues[taskId] || {};

                  const isUpdating =
                    updatingPostponed === taskKey;

                  return (
                    <div
                      className="postponed-card"
                      key={taskId || `postponed-${index}`}
                    >
                      <div className="postponed-information">
                        <h4>{getTaskTitle(task)}</h4>

                        {task.reason && <p>{task.reason}</p>}

                        <div className="task-meta">
                          {(task.duration || task.durationMinutes) && (
                            <span>
                              {task.duration || task.durationMinutes} minutes
                            </span>
                          )}

                          {task.priority && (
                            <span>{task.priority} priority</span>
                          )}

                          {task.deadline && (
                            <span>
                              Deadline: {formatDate(task.deadline)}
                            </span>
                          )}
                        </div>

                        <span className="postponed-label">
                          Not scheduled
                        </span>
                      </div>

                      <div className="postponed-actions">
                        <div className="reschedule-fields">
                          <label>
                            Choose date
                            <input
                              type="date"
                              value={values.date || ""}
                              min={dateInputValue(currentPlan?.startDate)}
                              max={dateInputValue(currentPlan?.endDate)}
                              onChange={(e) =>
                                updateRescheduleValue(
                                  taskId,
                                  "date",
                                  e.target.value
                                )
                              }
                              disabled={isUpdating || !taskId}
                            />
                          </label>

                          <label>
                            Start time
                            <input
                              type="time"
                              value={values.startTime || ""}
                              onChange={(e) =>
                                updateRescheduleValue(
                                  taskId,
                                  "startTime",
                                  e.target.value
                                )
                              }
                              disabled={isUpdating || !taskId}
                            />
                          </label>
                        </div>

                        <div className="postponed-buttons">
                          <button
                            className="reschedule-button"
                            disabled={isUpdating || !taskId}
                            onClick={() =>
                              reschedulePostponedTask(task)
                            }
                          >
                            {isUpdating
                              ? "Please wait..."
                              : "Reschedule"}
                          </button>

                          <button
                            className="dismiss-button"
                            disabled={isUpdating || !taskId}
                            onClick={() =>
                              dismissPostponedTask(task)
                            }
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="no-tasks">
                No postponed tasks. Your activities fit
                into the current plan!
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default MyTasks;
