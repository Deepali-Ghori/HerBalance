
"use strict";

const STEP = 15;
const BUFFER = 10;

// -------------------- TIME HELPERS --------------------

function minutes(time) {
  if (!time || !/^\d{2}:\d{2}$/.test(time)) return null;

  const [h, m] = time.split(":").map(Number);

  if (h > 23 || m > 59) return null;

  return h * 60 + m;
}

function timeText(value) {
  const h = Math.floor(value / 60) % 24;
  const m = value % 60;

  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function dateText(date) {
  return date.toISOString().slice(0, 10);
}

function weekday(date) {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC"
  });
}

function overlaps(a, b) {
  return a.start < b.end && b.start < a.end;
}

function createEventId(dateString, taskId, type) {
  return `${dateString}-${type}-${String(taskId)
    .replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

function getIndiaClock() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date());

  const values = {};

  parts.forEach(part => {
    values[part.type] = part.value;
  });

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute)
  };
}

function getNextDate(date) {
  const next = new Date(`${date}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + 1);

  return dateText(next);
}

function getPlannedSleepHours(wake, sleep) {
  let duration = wake - sleep;

  if (duration <= 0) {
    duration += 1440;
  }

  return duration / 60;
}

// -------------------- COMMITMENTS --------------------

function normalizeDay(day) {
  const value = String(day || "").trim().toLowerCase();

  const days = {
    mon: "monday",
    tue: "tuesday",
    tues: "tuesday",
    wed: "wednesday",
    thu: "thursday",
    thur: "thursday",
    thurs: "thursday",
    fri: "friday",
    sat: "saturday",
    sun: "sunday"
  };

  return days[value] || value;
}

function isOfficeHours(item) {
  const name = String(item.name || "").trim().toLowerCase();

  return [
    "office",
    "office hours",
    "office timing",
    "working hours",
    "work hours"
  ].includes(name);
}

// A commitment without recurrence information is treated
// as a one-time commitment on the first planning date.

function commitmentApplies(item, dayName, dateString, startDate) {
  const days = Array.isArray(item.days) ? item.days : [];
  const currentDay = normalizeDay(dayName);

  const frequency = String(
    item.frequency || "Once"
  ).trim().toLowerCase();

  // Specific weekdays take priority.
  if (days.length > 0) {
    return days.some(day => {
      const value = normalizeDay(day);

      if (value === "weekdays") {
        return [
          "monday",
          "tuesday",
          "wednesday",
          "thursday",
          "friday"
        ].includes(currentDay);
      }

      if (value === "weekends") {
        return ["saturday", "sunday"].includes(currentDay);
      }

      return value === currentDay;
    });
  }

  // Office hours default to Monday-Friday.
  if (isOfficeHours(item)) {
    return [
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday"
    ].includes(currentDay);
  }

  // Explicit daily recurrence.
  if (frequency === "daily") {
    return true;
  }

  // Explicit weekly recurrence.
  if (frequency === "weekly") {
    if (item.dayOfWeek) {
      return normalizeDay(item.dayOfWeek) === currentDay;
    }

    // Without a weekday, do not assume it happens every day.
    return dateString === startDate;
  }

  // Explicit alternate-day recurrence.
  if (frequency === "alternate days") {
    const first = new Date(`${startDate}T00:00:00.000Z`);
    const current = new Date(`${dateString}T00:00:00.000Z`);

    const difference = Math.round(
      (current - first) / 86400000
    );

    return difference >= 0 && difference % 2 === 0;
  }

  // Once or unspecified recurrence: first planning date only.
  return dateString === startDate;
}

// -------------------- HEALTH ANALYSIS --------------------

function getHealthProfile(input) {
  return {
    ...(input.profile || {}),
    ...(input.health || {})
  };
}

function healthMode(profile = {}) {
  if (profile.emergency === true) return "emergency";

  const stress = Number(profile.stress || 0);
  const energy = String(profile.energy || "").toLowerCase();
  const condition = String(profile.condition || "").toLowerCase();
  const mood = String(profile.mood || "").toLowerCase();
  const sleepHours = Number(profile.sleepHours || 0);

  if (
    profile.unwell === true ||
    condition === "unwell" ||
    condition === "recovering" ||
    energy === "exhausted" ||
    mood === "unwell"
  ) {
    return "recovery";
  }

  if (
    stress >= 8 ||
    energy === "low" ||
    energy === "very low" ||
    mood === "tired" ||
    mood === "low" ||
    mood === "stressed" ||
    condition === "tired" ||
    (sleepHours > 0 && sleepHours < 5)
  ) {
    return "light";
  }

  return "normal";
}

// -------------------- WELLNESS FOCUS --------------------

function createWellnessMessage(profile, mode, wake, sleep) {
  const observations = [];
  const priorities = [];

  const sleepHours = Number(profile.sleepHours || 0);
  const stress = Number(profile.stress || 0);

  const energy = String(profile.energy || "").toLowerCase();
  const mood = String(profile.mood || "").toLowerCase();
  const dietQuality = String(profile.dietQuality || "").toLowerCase();

  const water = Number(profile.waterIntake || 0);

  const plannedSleepHours = getPlannedSleepHours(wake, sleep);

  // 1. ACTUAL SLEEP

  if (sleepHours > 0 && sleepHours < 7) {
    const message =
      `You reported approximately ${sleepHours} hours of sleep. This may not be enough rest for your needs. Try protecting your bedtime and avoiding unnecessary late-night tasks.`;

    observations.push(message);

    priorities.push({
      title: "Sleep needs attention",
      level: "High",
      message,
      suggestion:
        "Protect your bedtime and make room for adequate rest before adding more tasks."
    });
  }

  // 2. PLANNED SLEEP

  if (plannedSleepHours < 7) {
    const message =
      `Your planned routine allows approximately ${plannedSleepHours.toFixed(1)} hours for sleep. Consider adjusting your bedtime or wake-up time.`;

    observations.push(message);

    priorities.push({
      title: "Increase planned sleep time",
      level: "High",
      message,
      suggestion:
        "Review your daily routine and reduce optional tasks if needed."
    });
  }

  // 3. HYDRATION

  const waterGoal = Number(
    profile.waterGoal || profile.dailyWaterGoal || 0
  );

  if (
    waterGoal > 0 &&
    water >= 0 &&
    water < waterGoal
  ) {
    const message =
      `You reported ${water} litres of water against your personal goal of ${waterGoal} litres.`;

    observations.push(message);

    priorities.push({
      title: "Hydration needs attention",
      level: "Medium",
      message,
      suggestion:
        "Keep water accessible and spread your fluid intake throughout the day according to your needs."
    });
  }

  // 4. STRESS

  if (stress >= 7) {
    const message =
      `You reported a stress level of ${stress}/10. A demanding schedule may feel harder to manage when stress is high.`;

    observations.push(message);

    priorities.push({
      title: "Stress management",
      level: "High",
      message,
      suggestion:
        "Focus on essential responsibilities first. Break large tasks into smaller steps and leave space for recovery breaks."
    });
  }

  // 5. MOOD

  if (mood === "tired" || mood === "low") {
    const message =
      `You described your current mood as ${mood}. Consider giving yourself some breathing room rather than filling every available time slot.`;

    observations.push(message);

    priorities.push({
      title: "Emotional well-being",
      level: "High",
      message,
      suggestion:
        "Keep your workload manageable and protect time for rest and activities that help you feel better."
    });
  }

  if (mood === "stressed" && stress < 7) {
    const message =
      "You described feeling stressed. Try keeping your schedule flexible and allowing time between demanding activities.";

    observations.push(message);

    priorities.push({
      title: "Reduce daily pressure",
      level: "Medium",
      message,
      suggestion:
        "Avoid scheduling demanding activities back-to-back."
    });
  }

  // 6. ENERGY

  if (
    energy === "low" ||
    energy === "very low" ||
    energy === "exhausted"
  ) {
    const message =
      "You reported low energy. Try completing demanding tasks during your better-energy periods and allowing time to rest.";

    observations.push(message);

    priorities.push({
      title: "Energy and rest",
      level: "High",
      message,
      suggestion:
        "Prioritize essential tasks and avoid unnecessary physical or mental workload."
    });
  }

  // 7. DIET

  if (
    dietQuality.includes("poor") ||
    dietQuality.includes("below")
  ) {
    const message =
      "Your answers suggest that your meals could be more balanced. Try not to skip meals and include simple nourishing food options.";

    observations.push(message);

    priorities.push({
      title: "Meal balance",
      level: "Medium",
      message,
      suggestion:
        "Keep regular meal times and prepare simple meals or snacks in advance."
    });
  } else if (dietQuality.includes("average")) {
    const message =
      "You described your diet as average. You could focus on maintaining regular meals and including a variety of foods.";

    observations.push(message);

    priorities.push({
      title: "Improve meal variety",
      level: "Low",
      message,
      suggestion:
        "Keep easy meal and snack options ready for busy days."
    });
  }

  // 8. LIGHT OR RECOVERY MODE

  if (mode === "light" || mode === "recovery") {
    priorities.push({
      title: "Protect personal time",
      level: "High",
      message:
        "Your current answers suggest that a lighter routine may be helpful.",
      suggestion:
        "Keep some time free for rest, relaxation and activities you enjoy."
    });
  }

  // 9. NO SPECIFIC CONCERNS

  if (observations.length === 0) {
    observations.push(
      "Your answers do not currently highlight a specific wellness concern. Continue maintaining a balanced routine and making time for yourself."
    );
  }

  // 10. STABLE WELLNESS IDS

  const wellnessIds = {
    "Sleep needs attention": "sleep",
    "Increase planned sleep time": "planned-sleep",
    "Hydration needs attention": "hydration",
    "Stress management": "stress",
    "Emotional well-being": "emotional-wellbeing",
    "Reduce daily pressure": "daily-pressure",
    "Energy and rest": "energy-rest",
    "Meal balance": "meal-balance",
    "Improve meal variety": "meal-variety",
    "Protect personal time": "personal-time"
  };

  priorities.forEach(priority => {
    priority.id =
      wellnessIds[priority.title] ||
      priority.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  });

  const headline =
    mode === "emergency"
      ? "Your well-being comes first. Tasks are paused."
      : mode === "recovery"
        ? "Your well-being needs priority today."
        : mode === "light"
          ? "Let's make your workload lighter."
          : priorities.length
            ? "A few areas of your well-being need attention."
            : "Keep a healthy balance throughout your day.";

  return {
    headline,
    mode,
    plannedSleepHours: Number(plannedSleepHours.toFixed(1)),
    reportedSleepHours: sleepHours || null,
    waterIntake: water,
    waterGoal: waterGoal || null,
    observations,
    priorities
  };
}

// -------------------- DIET SUGGESTIONS --------------------

function getMealSuggestions(profile = {}) {
  const preference = String(
    profile.dietPreference || "Vegetarian"
  ).toLowerCase();

  const vegan = preference.includes("vegan");

  const nonVeg =
    preference.includes("non") ||
    preference.includes("non-vegetarian");

  if (vegan) {
    return {
      breakfast: "Vegetable poha, sprouts or oats with fruit.",
      morningSnack: "Roasted chana, nuts or seasonal fruit.",
      lunch: "Dal, roti, vegetables and salad.",
      eveningSnack: "Sprouts chaat or fruit.",
      dinner: "Vegetable dal khichdi or tofu with roti."
    };
  }

  if (nonVeg) {
    return {
      breakfast: "Vegetable poha, eggs or curd with fruit.",
      morningSnack: "Roasted chana, nuts or seasonal fruit.",
      lunch: "Roti, vegetables and dal with eggs, fish or chicken if preferred.",
      eveningSnack: "Fruit, yogurt or sprouts chaat.",
      dinner: "Vegetable khichdi, dal or a balanced meal with your preferred protein."
    };
  }

  return {
    breakfast: "Vegetable poha with curd and fruit.",
    morningSnack: "Roasted chana, almonds or seasonal fruit.",
    lunch: "Dal, roti, vegetables and curd.",
    eveningSnack: "Sprouts chaat, fruit or yogurt.",
    dinner: "Vegetable dal khichdi or paneer with roti."
  };
}

function getMealType(name) {
  const value = String(name || "").toLowerCase();

  if (value.includes("breakfast")) return "breakfast";
  if (value.includes("lunch")) return "lunch";
  if (value.includes("dinner")) return "dinner";

  if (
    value.includes("morning") ||
    value.includes("mid-morning")
  ) {
    return "morningSnack";
  }

  return "eveningSnack";
}

// -------------------- VALIDATION --------------------

function validateInput(input) {
  const errors = [];

  if (!input || typeof input !== "object") {
    return ["Please provide planner information."];
  }

  if (
    !input.startDate ||
    !/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)
  ) {
    errors.push("Please select a valid start date.");
  } else {
    const parsed = new Date(`${input.startDate}T00:00:00.000Z`);

    if (
      Number.isNaN(parsed.getTime()) ||
      dateText(parsed) !== input.startDate
    ) {
      errors.push("Please select a valid start date.");
    }
  }

  const count = Number(input.planningDays || 1);

  if (!Number.isInteger(count) || count < 1 || count > 30) {
    errors.push("Planning period must be between 1 and 30 days.");
  }

  const profile = getHealthProfile(input);
  const routine = input.routine || {};

  const wake = profile.wakeTime || routine.wakeTime || "07:00";
  const sleep = profile.sleepTime || routine.sleepTime || "22:30";

  if (minutes(wake) === null) {
    errors.push("Please enter a valid wake-up time.");
  }

  if (minutes(sleep) === null) {
    errors.push("Please enter a valid bedtime.");
  }

  if (
    minutes(wake) !== null &&
    minutes(sleep) !== null &&
    minutes(wake) >= minutes(sleep)
  ) {
    errors.push("Wake-up time must be earlier than bedtime.");
  }

  if (!Array.isArray(input.tasks) || input.tasks.length === 0) {
    errors.push("Please add at least one task.");
  }

  (Array.isArray(input.tasks) ? input.tasks : []).forEach(
    (task, index) => {
      if (!task.title || !String(task.title).trim()) {
        errors.push(`Task ${index + 1}: enter a task name.`);
      }

      if (
        task.duration === null ||
        task.duration === undefined ||
        String(task.duration).trim() === "" ||
        !Number.isFinite(Number(task.duration)) ||
        Number(task.duration) <= 0
      ) {
        errors.push(`Task ${index + 1}: enter a valid duration.`);
      }

      if (
        task.deadline &&
        !/^\d{4}-\d{2}-\d{2}$/.test(task.deadline)
      ) {
        errors.push(`Task ${index + 1}: enter a valid deadline.`);
      }
    }
  );

  if (
    input.commitments !== undefined &&
    !Array.isArray(input.commitments)
  ) {
    errors.push("Commitments must be provided as a list.");
  }

  (Array.isArray(input.commitments) ? input.commitments : [])
    .forEach((item, index) => {
      if (!item.name || !String(item.name).trim()) {
        errors.push(`Commitment ${index + 1}: enter a name.`);
      }

      const start = minutes(item.start);
      const end = minutes(item.end);

      if (start === null || end === null || start >= end) {
        errors.push(
          `Commitment ${index + 1}: check its start and end times.`
        );
      }
    });

  return errors;
}

// -------------------- TASK FREQUENCY --------------------

function isDue(task, date) {
  const frequency = String(task.frequency || "Once").toLowerCase();
  const day = weekday(date);

  if (task.deadline && dateText(date) > task.deadline) {
    return false;
  }

  if (frequency === "daily") return true;

  if (frequency === "alternate days") {
    const first = new Date(`${task._firstDate}T00:00:00.000Z`);
    const diff = Math.round((date - first) / 86400000);

    return diff % 2 === 0;
  }

  if (frequency === "weekly") {
    if (task.dayOfWeek) {
      return normalizeDay(task.dayOfWeek) === normalizeDay(day);
    }

    const first = new Date(`${task._firstDate}T00:00:00.000Z`);
    const diff = Math.round((date - first) / 86400000);

    return diff % 7 === 0;
  }

  if (frequency === "monthly") {
    const first = new Date(`${task._firstDate}T00:00:00.000Z`);

    return date.getUTCDate() === first.getUTCDate();
  }

  return true;
}

function priorityValue(priority) {
  const value = String(priority || "Medium").toLowerCase();

  if (value === "high" || value === "urgent") return 1;
  if (value === "low") return 3;

  return 2;
}

// -------------------- TARGETED MOVEMENT REMINDERS --------------------

function createWellnessReminders(commitments, wake, sleep) {
  const reminders = [];

  function addReminder(time, title, message, type) {
    if (time < wake || time >= sleep) return;

    reminders.push({
      time: timeText(time),
      title,
      message,
      type
    });
  }

  commitments.forEach(item => {
    const start = minutes(item.start);
    const end = minutes(item.end);

    if (start === null || end === null) return;

    const duration = end - start;

    if (duration >= 90 && item.sitting !== false) {
      addReminder(
        start + 60,
        "Movement break",
        "If possible, stand up, stretch your shoulders and move around briefly.",
        "movement"
      );

      addReminder(
        start + 45,
        "Eye rest",
        "Look away from your screen for a short while when convenient.",
        "eye-rest"
      );
    }
  });

  const unique = new Map();

  reminders.forEach(item => {
    const key = `${item.time}-${item.type}-${item.title}`;
    unique.set(key, item);
  });

  return [...unique.values()].sort((a, b) =>
    a.time.localeCompare(b.time)
  );
}

// -------------------- PREPARATION CHECKLIST --------------------

function createPreparationChecklist(commitments, mealSuggestions) {
  const hasLongCommitment = commitments.some(item => {
    const start = minutes(item.start);
    const end = minutes(item.end);

    return start !== null && end !== null && end - start >= 240;
  });

  const checklist = [
    "Fill your water bottle"
  ];

  if (hasLongCommitment) {
    checklist.push(
      "Pack your lunchbox",
      "Carry a healthy snack",
      "Pack a seasonal fruit"
    );
  }

  checklist.push(
    "Keep your essentials ready for tomorrow"
  );

  return {
    title: "Prepare for tomorrow",
    items: checklist,
    snackSuggestion: mealSuggestions.morningSnack
  };
}

// -------------------- MAIN SCHEDULER --------------------

function generatePlanner(input) {
  const errors = validateInput(input);

  if (errors.length) {
    return { success: false, errors };
  }

  const profile = getHealthProfile(input);
  const routine = input.routine || {};

  const mode = healthMode(profile);
  const planningDays = Number(input.planningDays || 1);

  const wake = minutes(
    profile.wakeTime || routine.wakeTime || "07:00"
  );

  const sleep = minutes(
    profile.sleepTime || routine.sleepTime || "22:30"
  );

  const taskLimit = {
    normal: 480,
    light: 240,
    recovery: 120,
    emergency: 0
  }[mode];

  const firstDate = new Date(`${input.startDate}T00:00:00.000Z`);
  const indiaClock = getIndiaClock();

  const tasks = input.tasks.map((task, index) => ({
    ...task,
    _taskId: index,
    _firstDate: input.startDate
  })).sort((a, b) => {
    const deadlineDifference = String(
      a.deadline || "9999-12-31"
    ).localeCompare(String(b.deadline || "9999-12-31"));

    if (deadlineDifference !== 0) return deadlineDifference;

    return priorityValue(a.priority) - priorityValue(b.priority);
  });

  const meals = Array.isArray(input.meals)
    ? input.meals
    : Array.isArray(profile.meals)
      ? profile.meals
      : [
          { name: "Breakfast", start: "08:00", duration: 30 },
          { name: "Mid-morning snack", start: "11:00", duration: 15 },
          { name: "Lunch", start: "13:00", duration: 45 },
          { name: "Evening snack", start: "16:30", duration: 15 },
          { name: "Dinner", start: "20:00", duration: 45 }
        ];

  const dietSuggestions = getMealSuggestions(profile);

  const wellness = createWellnessMessage(
    profile,
    mode,
    wake,
    sleep
  );

  const timetable = [];
  const postponed = new Map();
  const scheduledOnce = new Set();
  const warnings = [];

  for (let dayIndex = 0; dayIndex < planningDays; dayIndex++) {
    const date = new Date(firstDate);

    date.setUTCDate(date.getUTCDate() + dayIndex);

    const dayName = weekday(date);
    const dateString = dateText(date);

    const isToday = dateString === indiaClock.date;
    const currentMinute = isToday ? indiaClock.minutes : wake;

    const events = [];
    let workload = 0;

    function addEvent(name, start, end, type, extra = {}) {
      if (
        start === null ||
        end === null ||
        start >= end ||
        start < 0 ||
        end > 1440
      ) {
        return;
      }

      events.push({
        title: name,
        start: timeText(start),
        end: timeText(end),
        startMinutes: start,
        endMinutes: end,
        type,
        ...extra
      });
    }

    // OVERNIGHT SLEEP

    events.push({
      id: createEventId(dateString, "overnight-sleep", "sleep"),
      title: "Sleep",
      start: timeText(sleep),
      end: timeText(wake),
      startMinutes: sleep,
      endMinutes: 1440 + wake,
      type: "sleep",
      endDate: getNextDate(dateString),
      endsNextDay: true,
      durationMinutes: getPlannedSleepHours(wake, sleep) * 60
    });

    // MORNING ROUTINE

    addEvent(
      "Morning routine",
      wake,
      Math.min(wake + 30, sleep),
      "routine"
    );

    // MEALS

    meals.forEach((meal, mealIndex) => {
      const start = minutes(meal.start);
      const duration = Number(meal.duration || 30);

      if (start === null || duration <= 0) return;

      const mealType = getMealType(meal.name);
      const mealName = meal.name || "Meal";

      addEvent(
        mealName,
        start,
        Math.min(start + duration, 1440),
        "meal",
        {
          id: createEventId(
            dateString,
            meal.id || `${mealIndex}-${mealName}`,
            "meal"
          ),
          taskId: null,
          category: "Diet",
          suggestion: dietSuggestions[mealType],
          preparationTip: "Prepare this meal in advance when possible.",
          carryTip: "Pack this meal or snack if you will be away from home."
        }
      );
    });

    // FIXED COMMITMENTS

    const officeWindows = [];
    const todaysCommitments = [];

    (input.commitments || []).forEach(item => {
      if (
        !commitmentApplies(
          item,
          dayName,
          dateString,
          input.startDate
        )
      ) {
        return;
      }

      const start = minutes(item.start);
      const end = minutes(item.end);

      if (start === null || end === null) return;

      todaysCommitments.push(item);

      if (isOfficeHours(item)) {
        officeWindows.push({ start, end });

        addEvent(
          item.name,
          start,
          end,
          "work-hours",
          { fixed: true }
        );
      } else {
        addEvent(
          item.name,
          start,
          end,
          "commitment",
          {
            fixed: true,
            sitting: Boolean(item.sitting)
          }
        );
      }
    });

    // TASKS DUE TODAY

    const dueTasks = tasks.filter(task => {
      if (!isDue(task, date)) return false;

      if (
        String(task.frequency || "Once").toLowerCase() === "once" &&
        scheduledOnce.has(task._taskId)
      ) {
        return false;
      }

      return true;
    });

    dueTasks.forEach(task => {
      const duration =
        Math.ceil(Number(task.duration) / STEP) * STEP;

      const category = String(task.category || "Personal");
      const isWorkTask = category.toLowerCase() === "work";

      if (
        mode === "emergency" ||
        workload + duration > taskLimit
      ) {
        postponed.set(task._taskId, {
          id: String(task.id || task._taskId),
          title: task.title,
          category,
          duration: Number(task.duration),
          priority: task.priority || "Medium",
          frequency: task.frequency || "Once",
          deadline: task.deadline || null,
          reason: mode === "emergency"
            ? "Tasks are paused because recovery and well-being need priority."
            : "Postponed to protect your available energy and avoid overloading your day."
        });

        return;
      }

      const possibleStarts = [];

      const earliestStart = Math.max(
        wake + 30,
        currentMinute
      );

      for (
        let start = Math.ceil(earliestStart / STEP) * STEP;
        start + duration <= sleep;
        start += STEP
      ) {
        possibleStarts.push(start);
      }

      if (isWorkTask && officeWindows.length) {
        possibleStarts.sort((a, b) => {
          const aInside = officeWindows.some(
            w => a >= w.start && a + duration <= w.end
          );

          const bInside = officeWindows.some(
            w => b >= w.start && b + duration <= w.end
          );

          if (aInside !== bInside) {
            return aInside ? -1 : 1;
          }

          return a - b;
        });
      }

      let found = false;

      for (const start of possibleStarts) {
        const candidate = {
          start,
          end: start + duration + BUFFER
        };

        const conflict = events.some(event => {
          if (isWorkTask && event.type === "work-hours") {
            return false;
          }

          return overlaps(candidate, {
            start: event.startMinutes,
            end: event.endMinutes
          });
        });

        if (conflict) continue;

        addEvent(
          task.title,
          start,
          start + duration,
          "task",
          {
            id: createEventId(
              dateString,
              task.id || task._taskId,
              "task"
            ),
            taskId: task.id || String(task._taskId),
            priority: task.priority || "Medium",
            category,
            deadline: task.deadline || null,
            frequency: task.frequency || "Once"
          }
        );

        workload += duration;
        found = true;

        if (
          String(task.frequency || "Once").toLowerCase() === "once"
        ) {
          scheduledOnce.add(task._taskId);
        }

        postponed.delete(task._taskId);
        break;
      }

      if (!found) {
        postponed.set(task._taskId, {
          id: String(task.id || task._taskId),
          title: task.title,
          category,
          duration: Number(task.duration),
          priority: task.priority || "Medium",
          frequency: task.frequency || "Once",
          deadline: task.deadline || null,
          reason:
            "No suitable free time was available without conflicting with fixed commitments, meals or sleep."
        });
      }
    });

    // PERSONAL TIME

    const personalStart = sleep - 30;
    const personalEnd = sleep;

    const personalConflict = events.some(event =>
      overlaps(
        { start: personalStart, end: personalEnd },
        {
          start: event.startMinutes,
          end: event.endMinutes
        }
      )
    );

    if (
      !personalConflict &&
      personalStart >= currentMinute
    ) {
      addEvent(
        "Personal time and relaxation",
        personalStart,
        personalEnd,
        "personal"
      );
    }

    // TARGETED MOVEMENT REMINDERS

    const wellnessReminders = createWellnessReminders(
      todaysCommitments,
      wake,
      sleep
    );

    const visibleReminders = wellnessReminders.filter(reminder => {
      const reminderTime = minutes(reminder.time);

      return !isToday || reminderTime >= currentMinute;
    });

    // HIDE PAST EVENTS FROM TODAY'S DISPLAY

    const visibleEvents = isToday
      ? events
          .filter(event => event.endMinutes > currentMinute)
          .map(event => {
            if (
              event.type !== "sleep" &&
              event.startMinutes < currentMinute
            ) {
              return {
                ...event,
                start: timeText(currentMinute),
                startMinutes: currentMinute
              };
            }

            return event;
          })
      : events;

    visibleEvents.sort((a, b) =>
      a.startMinutes - b.startMinutes ||
      a.endMinutes - b.endMinutes
    );

    // MEAL PLAN

    const mealPlan = visibleEvents
      .filter(event => event.type === "meal")
      .map(event => ({
        id: event.id,
        time: event.start,
        meal: event.title,
        category: "Diet",
        suggestion: event.suggestion,
        carryTip: event.carryTip
      }));

    timetable.push({
      date: dateString,
      day: dayName,
      healthMode: mode,
      scheduledTaskMinutes: workload,
      events: visibleEvents,
      mealPlan,
      wellnessReminders: visibleReminders
    });
  }

  // -------------------- FINAL MESSAGES --------------------

  if (mode !== "normal") {
    warnings.push(
      `Your planner is in ${mode} mode. Your workload has been reduced to protect your well-being.`
    );
  }

  if (postponed.size) {
    warnings.push(
      `${postponed.size} task(s) could not be scheduled. Review the postponed task list.`
    );
  }

  const firstDayCommitments = (input.commitments || []).filter(item =>
    commitmentApplies(
      item,
      weekday(firstDate),
      input.startDate,
      input.startDate
    )
  );

  const dailyPreparation = createPreparationChecklist(
    firstDayCommitments,
    dietSuggestions
  );

  return {
    success: true,
    mode,
    planningDays,
    timetable,
    postponedTasks: [...postponed.values()],
    warnings,
    wellness,
    dietSuggestions,
    dailyPreparation
  };
}

module.exports = {
  generatePlanner,
  validateInput
};
