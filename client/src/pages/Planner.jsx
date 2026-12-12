
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Planner.css";

const API_URL = "http://localhost:5000/api/planner";

const categories = [
  {
    id: "Work",
    title: "Work",
    description: "Office, meetings, projects and deadlines",
    icon: "💼",
  },
  {
    id: "Study",
    title: "Study",
    description: "Subjects, exams, assignments and placements",
    icon: "📚",
  },
  {
    id: "Household",
    title: "Household",
    description: "Chores, meals, errands and family responsibilities",
    icon: "🏡",
  },
];

const durationOptions = [
  { label: "Select duration", value: "" },
  { label: "15 minutes", value: 15 },
  { label: "20 minutes", value: 20 },
  { label: "30 minutes", value: 30 },
  { label: "45 minutes", value: 45 },
  { label: "1 hour", value: 60 },
  { label: "1.5 hours", value: 90 },
  { label: "2 hours", value: 120 },
  { label: "3 hours", value: 180 },
  { label: "4 hours", value: 240 },
];

const localDateString = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getPlanningRange = (period) => {
  const today = new Date();
  const start = new Date(today);
  const end = new Date(today);

  if (period === "weekly") {
    start.setDate(today.getDate() + 1);
    end.setDate(today.getDate() + 7);
  }

  return {
    startDate: localDateString(start),
    endDate: localDateString(end),
  };
};

const displayTime = (value) => {
  if (!value) return "";

  if (typeof value === "string" && value.includes("T")) {
    return new Date(value).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return value;
};

const formatDuration = (minutes) => {
  if (minutes === undefined || minutes === null || minutes === "") {
    return "Not specified";
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours && remainingMinutes) {
    return `${hours} hr ${remainingMinutes} min`;
  }

  if (hours) return `${hours} hr`;

  return `${remainingMinutes} min`;
};

const getEventMinutes = (event) => {
  if (typeof event.startMinutes === "number") {
    return event.startMinutes;
  }

  if (typeof event.start === "number") {
    return event.start;
  }

  if (typeof event.start === "string" && event.start.includes(":")) {
    const [hours, minutes] = event.start.split(":").map(Number);
    return hours * 60 + minutes;
  }

  return 0;
};

function Planner() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);

  const [selectedCategories, setSelectedCategories] = useState([]);

  const [details, setDetails] = useState({
    Work: "",
    Study: "",
    Household: "",
  });

  const [routine, setRoutine] = useState({
    wakeTime: "07:00",
    sleepTime: "22:30",
    travel: "",
  });

  const [planningPeriod, setPlanningPeriod] = useState("today");

  const [health, setHealth] = useState({
    sleepHours: "7",
    stress: "5",
    mood: "Okay",
    energy: "Medium",
    dietQuality: "Average",
    waterIntake: "2",
    dietPreference: "Vegetarian",
  });

  const [tasks, setTasks] = useState([]);
  const [commitments, setCommitments] = useState([]);

  const [schedule, setSchedule] = useState([]);
  const [postponedTasks, setPostponedTasks] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [wellness, setWellness] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const updateDetails = (category, value) => {
    setDetails((previous) => ({
      ...previous,
      [category]: value,
    }));
  };

  const updateRoutine = (field, value) => {
    setRoutine((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const updateHealth = (field, value) => {
    setHealth((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const toggleCategory = (category) => {
    setSelectedCategories((previous) =>
      previous.includes(category)
        ? previous.filter((item) => item !== category)
        : [...previous, category]
    );
  };

  const updateTask = (index, field, value) => {
    setTasks((previous) =>
      previous.map((task, taskIndex) =>
        taskIndex === index
          ? { ...task, [field]: value }
          : task
      )
    );
  };

  const continueToDetails = () => {
    if (selectedCategories.length === 0) {
      setError("Please select at least one responsibility category.");
      return;
    }

    setError("");
    setStep(2);
  };

  const continueToRoutine = () => {
    const hasDetails = selectedCategories.some(
      (category) => details[category].trim()
    );

    if (!hasDetails) {
      setError("Please enter your tasks or responsibilities.");
      return;
    }

    setError("");
    setStep(3);
  };

  // STEP 3: ANALYZE RESPONSIBILITIES

  const analyzeRoutine = async () => {
    setError("");
    setSuccessMessage("");

    const description = selectedCategories
      .map(
        (category) =>
          `${category} responsibilities:\n${details[category]}`
      )
      .join("\n\n");

    const payload = {
      description,
      categories: selectedCategories,
      details,
      routine,
      planningPeriod,
    };

    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message || "Could not analyze your routine."
        );
      }

      const extractedTasks = Array.isArray(data.tasks)
        ? data.tasks
        : Array.isArray(data.extractedTasks)
          ? data.extractedTasks
          : [];

      const extractedCommitments = Array.isArray(data.commitments)
        ? data.commitments
        : [];

      const normalizedTasks = extractedTasks.map((task, index) => ({
        ...task,
        id: task.id || `task-${index}-${Date.now()}`,
        title: task.title || task.name || "",
        category: task.category || "Study",
        duration:
          task.duration === null || task.duration === undefined
            ? ""
            : Number(task.duration),
        deadline: task.deadline || "",
        priority: task.priority || "Medium",
        frequency: task.frequency || "Once",
      }));

      setTasks(normalizedTasks);
      setCommitments(extractedCommitments);
      setStep(4);

      if (
        normalizedTasks.length === 0 &&
        extractedCommitments.length === 0
      ) {
        setSuccessMessage(
          "Your routine was analyzed. Please check the extracted details."
        );
      }
    } catch (err) {
      setError(err.message || "Something went wrong while analyzing.");
    } finally {
      setLoading(false);
    }
  };

  // STEP 4: HEALTH CHECK

  const continueAfterHealth = () => {
    setError("");

    if (
      health.sleepHours === "" ||
      Number(health.sleepHours) < 0 ||
      Number(health.sleepHours) > 24
    ) {
      setError("Please enter valid sleep hours between 0 and 24.");
      return;
    }

    if (
      health.waterIntake === "" ||
      Number(health.waterIntake) < 0 ||
      Number(health.waterIntake) > 10
    ) {
      setError("Please enter valid water intake between 0 and 10 litres.");
      return;
    }

    setStep(5);
  };

  // STEP 5: CONFIRM TASKS

  const continueAfterReview = () => {
    setError("");

    if (tasks.some((task) => !task.title?.trim())) {
      setError("Please make sure every task has a title.");
      return;
    }

    if (
      tasks.some(
        (task) =>
          task.duration === "" ||
          task.duration === null ||
          task.duration === undefined ||
          Number(task.duration) <= 0
      )
    ) {
      setError("Please select a duration for every task.");
      return;
    }

    const savedPlannerData = {
      selectedCategories,
      details,
      routine,
      health,
      tasks,
      commitments,
      planningPeriod,
    };

    sessionStorage.setItem(
      "herBalancePlanner",
      JSON.stringify(savedPlannerData)
    );

    setStep(6);
  };

  // STEP 6: GENERATE TIMETABLE

  const generateTimetable = async () => {
    setError("");
    setSuccessMessage("");
    setSchedule([]);
    setPostponedTasks([]);
    setWarnings([]);
    setWellness(null);

    const token = localStorage.getItem("herbalanceToken");

    if (!token) {
      setError("Your login session is missing. Please log in again.");
      return;
    }

    const range = getPlanningRange(planningPeriod);

    const planType = planningPeriod;
    const planningDays = planType === "today" ? 1 : 7;

    const payload = {
      planType,
      planningDays,
      ...range,
      planningPeriod,

      profile: {
        wakeTime: routine.wakeTime,
        sleepTime: routine.sleepTime,
      },

      routine,

      health: {
        sleepHours: Number(health.sleepHours),
        stress: Number(health.stress),
        mood: health.mood,
        energy: health.energy,
        dietQuality: health.dietQuality,
        waterIntake: Number(health.waterIntake),
        dietPreference: health.dietPreference,
      },

      selectedCategories,

      tasks: tasks.map((task) => ({
        ...task,
        duration: Number(task.duration),
        deadline: task.deadline || null,
      })),

      commitments: Array.isArray(commitments)
        ? commitments
        : [],
    };

    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        if (response.status === 401) {
          throw new Error(
            "Your login session is invalid or expired. Please log in again."
          );
        }

        throw new Error(
          data.message || "Could not generate your timetable."
        );
      }

      const generatedSchedule = Array.isArray(data.timetable)
        ? data.timetable
        : Array.isArray(data.schedule)
          ? data.schedule
          : [];

      const generatedWellness =
        data.wellness && typeof data.wellness === "object"
          ? data.wellness
          : null;

      const generatedWarnings = Array.isArray(data.warnings)
        ? data.warnings
        : [];

      const generatedPostponedTasks = Array.isArray(data.postponedTasks)
        ? data.postponedTasks
        : [];

      setSchedule(generatedSchedule);
      setWellness(generatedWellness);
      setWarnings(generatedWarnings);
      setPostponedTasks(generatedPostponedTasks);

      setSuccessMessage(
        data.message || "Your timetable has been generated!"
      );

      sessionStorage.setItem(
        "herBalanceGeneratedPlan",
        JSON.stringify({
          planType,
          schedule: generatedSchedule,
          postponedTasks: generatedPostponedTasks,
          warnings: generatedWarnings,
          wellness: generatedWellness,
          health: payload.health,
          range,
        })
      );
    } catch (err) {
      setError(err.message || "Something went wrong while generating.");
    } finally {
      setLoading(false);
    }
  };

  const goBackToReview = () => {
    setError("");
    setStep(5);
  };

  return (
    <div className="planner-page">
      <div className="planner-container">

        {/* HEADER */}

        <header className="planner-header">
          <p className="planner-eyebrow">
            HERBALANCE · SMART DAILY PLANNER
          </p>

          <h1>Make room for everything that matters.</h1>

          {/* <p>
            A balanced plan for your work, studies, household
            responsibilities and well-being.
          </p> */}
        </header>

        {/* PROGRESS */}

        <div className="planner-progress">
          {[
            "Choose",
            "Responsibilities",
            "Routine",
            "Health",
            "Review",
            "Plan",
          ].map((label, index) => (
            <span
              key={label}
              className={step >= index + 1 ? "active" : ""}
            >
              {index + 1}. {label}
            </span>
          ))}
        </div>

        {error && (
          <div className="planner-error">
            {error}
          </div>
        )}

        {successMessage && (
          <div className="planner-success">
            {successMessage}
          </div>
        )}

        {/* STEP 1: SELECT RESPONSIBILITIES */}

        {step === 1 && (
          <section className="planner-card">
            <h2>What does your day involve?</h2>

            <p>
              Select all the areas you want HerBalance to help
              you organize.
            </p>

            <div className="category-grid">
              {categories.map((category) => (
                <button
                  type="button"
                  key={category.id}
                  className={`category-card ${
                    selectedCategories.includes(category.id)
                      ? "selected"
                      : ""
                  }`}
                  onClick={() => toggleCategory(category.id)}
                >
                  <span className="category-icon">
                    {category.icon}
                  </span>

                  <h3>{category.title}</h3>

                  <p>{category.description}</p>

                  <span>
                    {selectedCategories.includes(category.id)
                      ? "✓ Selected"
                      : "Select"}
                  </span>
                </button>
              ))}
            </div>

            <button
              type="button"
              className="planner-primary-btn"
              onClick={continueToDetails}
            >
              Continue
            </button>
          </section>
        )}

        {/* STEP 2: ENTER RESPONSIBILITIES */}

        {step === 2 && (
          <section className="planner-card">
            <h2>Tell us what you need to manage.</h2>

            <p>
              Enter your tasks in simple language. You can
              separate multiple tasks using commas or new lines.
              Include deadlines, exam dates, meetings and other
              important details wherever possible.
            </p>

            {selectedCategories.map((category) => (
              <div className="planner-input-group" key={category}>
                <label>
                  <strong>
                    {categories.find((item) => item.id === category)?.icon}{" "}
                    {category}
                  </strong>
                </label>

                <textarea
                  value={details[category]}
                  onChange={(event) =>
                    updateDetails(category, event.target.value)
                  }
                  placeholder={
                    category === "Work"
                      ? "Example: Complete project presentation by 10 December, attend team meeting on Monday, reply to office emails..."
                      : category === "Study"
                        ? "Example: Study Java daily for 2 hours, prepare DBMS syllabus for exam on 16 December, complete assignment by 10 December, practice DSA..."
                        : "Example: Prepare dinner daily, do laundry twice a week, grocery shopping on Saturday, clean the kitchen..."
                  }
                  rows={5}
                />
              </div>
            ))}

            <div className="planner-button-row">
              <button
                type="button"
                className="planner-secondary-btn"
                onClick={() => setStep(1)}
              >
                Back
              </button>

              <button
                type="button"
                className="planner-primary-btn"
                onClick={continueToRoutine}
              >
                Continue
              </button>
            </div>
          </section>
        )}

        {/* STEP 3: DAILY ROUTINE */}

        {step === 3 && (
          <section className="planner-card">
            <h2>Let's understand your daily routine.</h2>

            {/* <p>
              These details help us arrange tasks around your
              normal day instead of filling every available hour.
            </p> */}

            <div className="routine-grid">
              <div className="planner-input-group">
                <label>Usual wake-up time</label>

                <input
                  type="time"
                  value={routine.wakeTime}
                  onChange={(event) =>
                    updateRoutine("wakeTime", event.target.value)
                  }
                />
              </div>

              <div className="planner-input-group">
                <label>Usual bedtime</label>

                <input
                  type="time"
                  value={routine.sleepTime}
                  onChange={(event) =>
                    updateRoutine("sleepTime", event.target.value)
                  }
                />
              </div>
            </div>

            <div className="planner-input-group">
              <label>Travel and commute details (optional)</label>

              <textarea
                value={routine.travel}
                onChange={(event) =>
                  updateRoutine("travel", event.target.value)
                }
                placeholder="Example: Travel to college from 8 AM to 9 AM and return from 5 PM to 6 PM by public transport."
                rows={3}
              />

              <small>
                Mention travel timings and mode of transport if
                relevant. Travel should not automatically be
                treated as study or work time.
              </small>
            </div>

            <div className="planner-button-row">
              <button
                type="button"
                className="planner-secondary-btn"
                onClick={() => setStep(2)}
              >
                Back
              </button>

              <button
                type="button"
                className="planner-primary-btn"
                onClick={analyzeRoutine}
                disabled={loading}
              >
                {loading ? "Analyzing..." : "Analyze My Routine"}
              </button>
            </div>
          </section>
        )}

        {/* STEP 4: HEALTH QUESTIONNAIRE */}

        {step === 4 && (
          <section className="planner-card">
            <h2>Let's check in with your health 🌸</h2>

            {/* <p>
              Your well-being matters as much as your responsibilities.
              These answers help the planner make more balanced
              suggestions. This is a general wellness check-in,
              not a medical diagnosis.
            </p> */}

            <div className="health-questionnaire">

              <label>
                How many hours did you sleep?
                <input
                  type="number"
                  min="0"
                  max="24"
                  step="0.5"
                  value={health.sleepHours}
                  onChange={(event) =>
                    updateHealth("sleepHours", event.target.value)
                  }
                />
              </label>

              <label>
                Current stress level: {health.stress}/10
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={health.stress}
                  onChange={(event) =>
                    updateHealth("stress", event.target.value)
                  }
                />
              </label>

              <label>
                How is your mood today?
                <select
                  value={health.mood}
                  onChange={(event) =>
                    updateHealth("mood", event.target.value)
                  }
                >
                  <option>Happy</option>
                  <option>Okay</option>
                  <option>Tired</option>
                  <option>Stressed</option>
                  <option>Low</option>
                </select>
              </label>

              <label>
                How is your energy level?
                <select
                  value={health.energy}
                  onChange={(event) =>
                    updateHealth("energy", event.target.value)
                  }
                >
                  <option>High</option>
                  <option>Medium</option>
                  <option>Low</option>
                </select>
              </label>

              <label>
                How would you describe your diet?
                <select
                  value={health.dietQuality}
                  onChange={(event) =>
                    updateHealth("dietQuality", event.target.value)
                  }
                >
                  <option>Good</option>
                  <option>Average</option>
                  <option>Poor</option>
                </select>
              </label>

              <label>
                Approximate daily water intake (litres)
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.25"
                  value={health.waterIntake}
                  onChange={(event) =>
                    updateHealth("waterIntake", event.target.value)
                  }
                />
              </label>

              <label>
                Dietary preference
                <select
                  value={health.dietPreference}
                  onChange={(event) =>
                    updateHealth("dietPreference", event.target.value)
                  }
                >
                  <option>Vegetarian</option>
                  <option>Non-vegetarian</option>
                  <option>Vegan</option>
                </select>
              </label>

            </div>

            <div className="planner-button-row">
              <button
                type="button"
                className="planner-secondary-btn"
                onClick={() => setStep(3)}
              >
                Back
              </button>

              <button
                type="button"
                className="planner-primary-btn"
                onClick={continueAfterHealth}
              >
                Continue to Task Review
              </button>
            </div>
          </section>
        )}

        {/* STEP 5: REVIEW EXTRACTED TASKS */}

        {step === 5 && (
          <section className="planner-card">
            <h2>Review your responsibilities</h2>

            <p>
              HerBalance has identified the following tasks.
              Check the details and select a duration for each task.
            </p>

            {tasks.length === 0 && (
              <p>
                No separate tasks were extracted. You can go back
                and add more details to your responsibilities.
              </p>
            )}

            {tasks.map((task, index) => (
              <div className="review-task-card" key={task.id || index}>
                <h3>
                  {index + 1}. {task.title}
                </h3>

                <div className="review-task-fields">

                  <label>
                    Category
                    <select
                      value={task.category}
                      onChange={(event) =>
                        updateTask(index, "category", event.target.value)
                      }
                    >
                      <option value="Work">Work</option>
                      <option value="Study">Study</option>
                      <option value="Household">Household</option>
                    </select>
                  </label>

                  <label>
                    Duration
                    <select
                      value={task.duration}
                      onChange={(event) =>
                        updateTask(
                          index,
                          "duration",
                          event.target.value === ""
                            ? ""
                            : Number(event.target.value)
                        )
                      }
                    >
                      {durationOptions.map((option) => (
                        <option
                          key={option.label}
                          value={option.value}
                        >
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Deadline
                    <input
                      type="date"
                      value={task.deadline || ""}
                      onChange={(event) =>
                        updateTask(index, "deadline", event.target.value)
                      }
                    />
                  </label>

                  <label>
                    Priority
                    <select
                      value={task.priority || "Medium"}
                      onChange={(event) =>
                        updateTask(index, "priority", event.target.value)
                      }
                    >
                      <option>High</option>
                      <option>Medium</option>
                      <option>Low</option>
                    </select>
                  </label>

                  <label>
                    Frequency
                    <select
                      value={task.frequency || "Once"}
                      onChange={(event) =>
                        updateTask(index, "frequency", event.target.value)
                      }
                    >
                      <option>Once</option>
                      <option>Daily</option>
                      <option>Weekly</option>
                      <option>Monthly</option>
                    </select>
                  </label>

                </div>
              </div>
            ))}

            {commitments.length > 0 && (
              <div className="commitments-section">
                <h3>Fixed commitments</h3>

                {commitments.map((commitment, index) => (
                  <div key={index} className="commitment-item">
                    <strong>
                      {commitment.title || commitment.name || "Commitment"}
                    </strong>

                    {commitment.date && (
                      <span> · {commitment.date}</span>
                    )}

                    {commitment.startTime && (
                      <span>
                        {" "}
                        · {displayTime(commitment.startTime)}
                      </span>
                    )}

                    {commitment.endTime && (
                      <span>
                        {" – "}{displayTime(commitment.endTime)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="planner-button-row">
              <button
                type="button"
                className="planner-secondary-btn"
                onClick={() => setStep(4)}
              >
                Back to Health
              </button>

              <button
                type="button"
                className="planner-primary-btn"
                onClick={continueAfterReview}
              >
                Confirm Tasks
              </button>
            </div>
          </section>
        )}

        {/* STEP 6: CHOOSE TODAY OR WEEKLY PLAN */}

        {step === 6 && (
          <section className="planner-card">
            <h2>Your balanced timetable 🌷</h2>

            <p>
              Choose the type of plan you want HerBalance to create.
              Your tasks, meals, rest and wellness activities will be
              arranged around your routine.
            </p>

            <div className="category-grid">

              <button
                type="button"
                className={`category-card ${
                  planningPeriod === "today" ? "selected" : ""
                }`}
                onClick={() => setPlanningPeriod("today")}
              >
                <span className="category-icon">☀️</span>

                <h3>Today Plan</h3>

                <p>
                  Organize the remaining activities for today,
                  based on your current time.
                </p>

                <span>
                  {planningPeriod === "today"
                    ? "✓ Selected"
                    : "Select"}
                </span>
              </button>

              <button
                type="button"
                className={`category-card ${
                  planningPeriod === "weekly" ? "selected" : ""
                }`}
                onClick={() => setPlanningPeriod("weekly")}
              >
                <span className="category-icon">📅</span>

                <h3>Weekly Plan</h3>

                <p>
                  Plan tomorrow and the next six days,
                  with separate sections for each day.
                </p>

                <span>
                  {planningPeriod === "weekly"
                    ? "✓ Selected"
                    : "Select"}
                </span>
              </button>

            </div>

            <div className="planner-button-row">
              <button
                type="button"
                className="planner-secondary-btn"
                onClick={goBackToReview}
              >
                Back to Review
              </button>

              <button
                type="button"
                className="planner-primary-btn"
                onClick={generateTimetable}
                disabled={loading}
              >
                {loading
                  ? "Creating your plan..."
                  : `Generate ${
                      planningPeriod === "today" ? "Today" : "Weekly"
                    } Plan`}
              </button>
            </div>

            {/* TIMETABLE DISPLAY */}

            {schedule.length > 0 && (
              <div className="generated-timetable">
                <h2>
                  {planningPeriod === "today"
                    ? "Your Today's Schedule"
                    : "Your Weekly Schedule"}
                </h2>

                {schedule.map((day, dayIndex) => (
                  <div
                    className="schedule-day"
                    key={day.date || dayIndex}
                  >
                    <h3>
                      {day.day || "Daily Schedule"}
                      {day.date && ` · ${day.date}`}
                    </h3>

                    {Array.isArray(day.events) &&
                    day.events.length > 0 ? (
                      [...day.events]
                        .sort(
                          (a, b) =>
                            getEventMinutes(a) - getEventMinutes(b)
                        )
                        .map((event, eventIndex) => (
                          <div
                            className="schedule-item"
                            key={
                              event.id ||
                              `${dayIndex}-${eventIndex}`
                            }
                          >
                            <div className="schedule-time">
                              {displayTime(event.start)}
                              {" – "}
                              {displayTime(event.end)}
                            </div>

                            <div className="schedule-details">
                              <h3>
                                {event.title ||
                                  event.task ||
                                  "Scheduled activity"}
                              </h3>

                              {event.category && (
                                <span>{event.category}</span>
                              )}

                              {event.duration !== undefined &&
                                event.duration !== null && (
                                  <p>
                                    {formatDuration(
                                      Number(event.duration)
                                    )}
                                  </p>
                                )}

                              {event.description && (
                                <p>{event.description}</p>
                              )}

                              {event.suggestion && (
                                <p>{event.suggestion}</p>
                              )}

                              {event.type && (
                                <small>{event.type}</small>
                              )}
                            </div>
                          </div>
                        ))
                    ) : (
                      <p>No activities scheduled for this day.</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* WELLNESS FOCUS */}

            {schedule.length > 0 && wellness && (
              <div className="wellness-focus-section">
                <h2>🌸 Your Wellness Focus</h2>

                <p className="wellness-focus-headline">
                  {wellness.headline ||
                    "Let's make your well-being a priority."}
                </p>

                {Array.isArray(wellness.observations) &&
                  wellness.observations.length > 0 && (
                    <div className="wellness-observations">
                      <h3>What your answers tell us</h3>

                      {wellness.observations.map((item, index) => (
                        <p key={index}>
                          {typeof item === "string"
                            ? item
                            : item.message || item.title || ""}
                        </p>
                      ))}
                    </div>
                  )}

                {Array.isArray(wellness.priorities) &&
                  wellness.priorities.length > 0 && (
                    <div className="wellness-priorities">
                      <h3>What needs your attention</h3>

                      {wellness.priorities.map((item, index) => (
                        <div
                          className="wellness-priority-card"
                          key={index}
                        >
                          <div className="wellness-priority-heading">
                            <h4>{item.title}</h4>

                            {item.level && (
                              <span>{item.level} priority</span>
                            )}
                          </div>

                          {item.message && <p>{item.message}</p>}

                          {item.suggestion && (
                            <p>
                              <strong>Focus on:</strong>{" "}
                              {item.suggestion}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                {(!Array.isArray(wellness.priorities) ||
                  wellness.priorities.length === 0) && (
                  <p>
                    Your answers do not currently indicate a specific
                    wellness priority. Continue maintaining balanced
                    meals, sufficient rest and regular breaks.
                  </p>
                )}
              </div>
            )}

            {/* WARNINGS */}

            {warnings.length > 0 && (
              <div className="planner-warning-section">
                <h3>Planner suggestions</h3>

                {warnings.map((warning, index) => (
                  <p key={index}>
                    {typeof warning === "string"
                      ? warning
                      : warning.message || JSON.stringify(warning)}
                  </p>
                ))}
              </div>
            )}

            {/* POSTPONED TASKS */}

            {postponedTasks.length > 0 && (
              <div className="postponed-section">
                <h3>Tasks to plan later</h3>

                {postponedTasks.map((task, index) => (
                  <div key={task.id || index}>
                    {typeof task === "string"
                      ? task
                      : task.title || task.name || "Unscheduled task"}

                    {typeof task === "object" && task.reason && (
                      <p>{task.reason}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* WELL-BEING NOTE */}

            {schedule.length > 0 && (
              <>
                <p className="planner-wellbeing-note">
                  Your health is not another deadline. HerBalance
                  helps you make room for your well-being alongside
                  your responsibilities.
                </p>

                {/* NAVIGATION TO MY TASKS */}

                <div className="planner-button-row my-tasks-navigation">
                  <button
                    type="button"
                    className="planner-primary-btn"
                    onClick={() => navigate("/my-tasks")}
                  >
                    Go to My Tasks →
                  </button>
                </div>
              </>
            )}
          </section>
        )}

      </div>
    </div>
  );
}

export default Planner;
