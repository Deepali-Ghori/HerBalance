
"use strict";

const { GoogleGenAI } = require("@google/genai");
const Planner = require("../models/Planner");
const { generatePlanner } = require("../planner/scheduler");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

// -------------------- DATE HELPERS --------------------

function getTodayDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function addDays(dateString, numberOfDays) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + numberOfDays);
  return date.toISOString().slice(0, 10);
}

function formatDate(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function validateDate(year, month, day) {
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return formatDate(date);
}

// -------------------- NORMALIZATION HELPERS --------------------

function normalizeTime(value) {
  if (!value || typeof value !== "string") return null;

  const match = value.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);

  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours > 23 || minutes > 59) return null;

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function normalizeDeadline(value) {
  if (!value || typeof value !== "string") return null;

  const cleaned = value.trim().toLowerCase();
  const todayString = getTodayDate();

  const [todayYear, todayMonth, todayDay] =
    todayString.split("-").map(Number);

  const today = new Date(todayYear, todayMonth - 1, todayDay);

  if (cleaned === "today") return todayString;

  if (cleaned === "tomorrow") {
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return formatDate(tomorrow);
  }

  const isoMatch = cleaned.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (isoMatch) {
    return validateDate(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3])
    );
  }

  const numericMatch = cleaned.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);

  if (numericMatch) {
    return validateDate(
      Number(numericMatch[3]),
      Number(numericMatch[2]),
      Number(numericMatch[1])
    );
  }

  const monthNames = {
    january: 0, jan: 0,
    february: 1, feb: 1,
    march: 2, mar: 2,
    april: 3, apr: 3,
    may: 4,
    june: 5, jun: 5,
    july: 6, jul: 6,
    august: 7, aug: 7,
    september: 8, sep: 8,
    october: 9, oct: 9,
    november: 10, nov: 10,
    december: 11, dec: 11
  };

  const monthMatch = cleaned.match(
    /^(\d{1,2})\s+([a-z]+)(?:,?\s+(\d{4}))?$/
  );

  if (monthMatch && monthNames[monthMatch[2]] !== undefined) {
    const day = Number(monthMatch[1]);
    const month = monthNames[monthMatch[2]];
    let year = monthMatch[3] ? Number(monthMatch[3]) : todayYear;

    let result = validateDate(year, month + 1, day);

    if (!result) return null;

    if (!monthMatch[3] && result < todayString) {
      year++;
      result = validateDate(year, month + 1, day);
    }

    return result;
  }

  return null;
}

function normalizeDuration(value) {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
  ) {
    return null;
  }

  const duration = Number(value);

  return Number.isFinite(duration) && duration > 0
    ? Math.round(duration)
    : null;
}

function normalizeOption(value, options, fallback) {
  const found = options.find(
    option =>
      option.toLowerCase() ===
      String(value || "").trim().toLowerCase()
  );

  return found || fallback;
}

function timeToMinutes(value) {
  const time = normalizeTime(value);
  if (!time) return null;

  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function getEventStartMinutes(event) {
  if (Number.isFinite(Number(event.startMinutes))) {
    return Number(event.startMinutes);
  }

  return timeToMinutes(event.start || event.startTime);
}

function getEventEndMinutes(event) {
  if (Number.isFinite(Number(event.endMinutes))) {
    return Number(event.endMinutes);
  }

  const end = timeToMinutes(event.end || event.endTime);
  const start = getEventStartMinutes(event);

  if (end === null) return null;

  if (event.endsNextDay && end <= start) {
    return end + 1440;
  }

  return end;
}

// -------------------- GEMINI RETRY --------------------

async function generateWithRetry(prompt, maxAttempts = 3) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: prompt,
        config: {
          responseMimeType: "application/json"
        }
      });
    } catch (error) {
      const status = Number(error.status);
      const temporaryError = [429, 500, 503, 504].includes(status);

      if (!temporaryError || attempt === maxAttempts) {
        throw error;
      }

      console.log(
        `Gemini temporarily unavailable. Retrying (${attempt}/${maxAttempts})...`
      );

      await new Promise(resolve =>
        setTimeout(resolve, attempt * 2000)
      );
    }
  }
}

// -------------------- ANALYZE USER ROUTINE --------------------

async function analyzeRoutine(req, res) {
  try {
    const description =
      req.body?.description ||
      req.body?.routineText ||
      req.body?.routineDescription ||
      "";

    const profile = req.body?.profile || {};

    if (typeof description !== "string" || !description.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please describe your routine and tasks."
      });
    }

    const today = getTodayDate();

    const prompt = `
You are HerBalance, an intelligent daily planning assistant.

Today's date is ${today}.
Timezone: Asia/Kolkata.

Extract all tasks, deadlines, durations and fixed commitments
from the user's description.

Return ONLY valid JSON in this structure:

{
  "routine": {
    "wakeTime": null,
    "sleepTime": null
  },
  "tasks": [
    {
      "title": "",
      "duration": null,
      "priority": "Medium",
      "category": "Personal",
      "deadline": null,
      "frequency": "Once",
      "dayOfWeek": null
    }
  ],
  "commitments": [
    {
      "name": "",
      "start": null,
      "end": null,
      "days": [],
      "sitting": false
    }
  ]
}

TASK RULES:

1. Extract every distinct task.
2. Never create duplicate tasks.
3. Keep different subjects and assignments as separate tasks.
4. Duration must be numeric minutes.
5. Convert 2 hours to 120 and 1.5 hours to 90.
6. If duration is not mentioned, use null.
7. Never invent a duration.
8. Extract every explicitly mentioned deadline.
9. Convert understood deadlines into YYYY-MM-DD.
10. Resolve relative dates using today's date: ${today}.
11. For weekdays, choose the next occurrence of that weekday,
unless the user clearly indicates another date.
12. Understand phrases such as "by Monday", "next Friday",
"on 16 December", "16/12/2026" and "before my exam".
13. If the year is not mentioned, use the next upcoming occurrence.
14. Do not invent a deadline when the date is unclear.
15. A missing deadline is not a reason to ask a question.
16. Do not remove a task just because its deadline is missing.
17. Study tasks are Daily by default unless clearly one-time.
18. Household tasks are Daily by default unless clearly occasional.
19. Use categories: Work, Study, Household, Personal, Health.
20. Use priorities: High, Medium, Low.
21. Use frequencies: Once, Daily, Alternate days, Weekly.
22. Do not treat sleep, meals or breaks as tasks.
23. Do not repeat fixed commitments as tasks.

COMMITMENT RULES:

1. Extract office, college, classes and fixed meetings.
2. Extract start and end times when both are provided.
3. Use 24-hour time format.
4. Use full weekday names.
5. If days are not mentioned, use an empty array.
6. Never invent commitment times.
7. Do not create commitments without both start and end times.
8. Extract travel timings only when clearly provided.

ROUTINE RULES:

1. Extract wake-up time separately.
2. Extract bedtime separately.
3. Use 24-hour time format.
4. Use null if not mentioned.

TASK TITLE RULES:

1. Use clear Title Case task titles.
2. Remove phrases such as "I have to", "I need to", "I want to".
3. Remove deadline phrases from titles when extracted separately.
4. Preserve technical terms such as Java, DBMS, DSA,
HTML, CSS and JavaScript.
5. Do not change the task's meaning.

EXAMPLES:

Input: "complete Java assignment by Monday"
Title: "Complete Java Assignment"
Deadline: Calculate the next Monday from ${today}.

Input: "study Java every day for 2 hours"
Title: "Study Java"
Duration: 120
Frequency: Daily

Input: "prepare presentation for 10 December"
Title: "Prepare Presentation"
Deadline: YYYY-MM-DD for the next relevant 10 December.

Input: "wash clothes"
Title: "Wash Clothes"
Deadline: null

USER DESCRIPTION:
${description.trim()}

ADDITIONAL PROFILE:
${JSON.stringify(profile)}
`;

    const response = await generateWithRetry(prompt);
    const parsed = JSON.parse(response.text);

    const seenTasks = new Set();

    const tasks = (Array.isArray(parsed.tasks) ? parsed.tasks : [])
      .filter(task => {
        const title = String(task.title || "").trim();
        const key = title.toLowerCase();

        if (!title || seenTasks.has(key)) return false;

        seenTasks.add(key);
        return true;
      })
      .map(task => {
        const category = normalizeOption(
          task.category,
          ["Work", "Study", "Household", "Personal", "Health"],
          "Personal"
        );

        const defaultFrequency =
          category === "Study" || category === "Household"
            ? "Daily"
            : "Once";

        return {
          title: String(task.title).trim(),
          duration: normalizeDuration(task.duration),

          priority: normalizeOption(
            task.priority,
            ["High", "Medium", "Low"],
            "Medium"
          ),

          category,
          deadline: normalizeDeadline(task.deadline),

          frequency: normalizeOption(
            task.frequency,
            ["Once", "Daily", "Alternate days", "Weekly"],
            defaultFrequency
          ),

          dayOfWeek: task.dayOfWeek || null
        };
      });

    const commitments = (
      Array.isArray(parsed.commitments) ? parsed.commitments : []
    )
      .map(commitment => ({
        name: String(commitment.name || "").trim(),
        start: normalizeTime(commitment.start),
        end: normalizeTime(commitment.end),
        days: Array.isArray(commitment.days)
          ? commitment.days
          : [],
        sitting: Boolean(commitment.sitting)
      }))
      .filter(commitment =>
        commitment.name &&
        commitment.start &&
        commitment.end &&
        commitment.start < commitment.end
      );

    const missingTasks = tasks.filter(task => task.duration === null);

    const missingInformation = missingTasks.map(
      task => `duration for ${task.title}`
    );

    const questions = missingTasks.map(
      task => `How much time do you need for "${task.title}"?`
    );

    return res.json({
      success: true,

      routine: {
        wakeTime: normalizeTime(parsed.routine?.wakeTime),
        sleepTime: normalizeTime(parsed.routine?.sleepTime)
      },

      tasks,
      commitments,
      missing_information: missingInformation,
      questions
    });

  } catch (error) {
    console.error("Gemini planner analysis error:", error);

    const status = Number(error.status);

    if ([429, 500, 503, 504].includes(status)) {
      return res.status(503).json({
        success: false,
        message:
          "Our AI planner is temporarily busy. Please try again in a minute."
      });
    }

    return res.status(500).json({
      success: false,
      message: "Could not understand the routine. Please try again."
    });
  }
}

// -------------------- GENERATE AND SAVE PLAN --------------------

async function generateAndSavePlanner(req, res) {
  try {
    const planType = String(req.body?.planType || "").toLowerCase();

    if (!["today", "weekly"].includes(planType)) {
      return res.status(400).json({
        success: false,
        message: "Please select Today or Weekly plan."
      });
    }

    if (!req.user?.userId) {
      return res.status(401).json({
        success: false,
        message: "Please log in to generate your plan."
      });
    }

    const startDate =
      planType === "today"
        ? getTodayDate()
        : addDays(getTodayDate(), 1);

    const planningDays = planType === "today" ? 1 : 7;
    const endDate = addDays(startDate, planningDays - 1);

    const plannerInput = {
      ...req.body,
      startDate,
      planningDays
    };

    const result = generatePlanner(plannerInput);

    if (!result.success) {
      return res.status(400).json(result);
    }

    const existingPlans = await Planner.find({
      userId: req.user.userId
    })
      .select("addressedWellnessIds")
      .lean();

    const addressedWellnessIds = [
      ...new Set(
        existingPlans.flatMap(plan => plan.addressedWellnessIds || [])
      )
    ];

    const savedPlan = await Planner.findOneAndUpdate(
      {
        userId: req.user.userId,
        planType
      },
      {
        $set: {
          startDate,
          endDate,
          timetable: result.timetable || [],
          postponedTasks: result.postponedTasks || [],
          warnings: result.warnings || [],
          completedTaskIds: [],
          dietSuggestions: result.dietSuggestions || [],
          dailyPreparation: result.dailyPreparation || [],
          wellness: result.wellness || {},
          addressedWellnessIds
        }
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );

    return res.status(200).json({
      success: true,
      message: `${planType === "today" ? "Today's" : "Weekly"} plan generated successfully.`,
      planType,
      startDate,
      endDate,
      ...result,
      addressedWellnessIds,
      savedPlanId: savedPlan._id
    });

  } catch (error) {
    console.error("Generate and save planner error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not generate and save your timetable."
    });
  }
}

// -------------------- GET SAVED PLAN --------------------

async function getSavedPlan(req, res) {
  try {
    const planType = String(req.params.planType || "").toLowerCase();

    if (!["today", "weekly"].includes(planType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan type."
      });
    }

    const plan = await Planner.findOne({
      userId: req.user.userId,
      planType
    });

    const allPlans = await Planner.find({
      userId: req.user.userId
    })
      .select("addressedWellnessIds")
      .lean();

    const addressedWellnessIds = [
      ...new Set(
        allPlans.flatMap(item => item.addressedWellnessIds || [])
      )
    ];

    return res.status(200).json({
      success: true,
      plan,
      addressedWellnessIds
    });

  } catch (error) {
    console.error("Get saved planner error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not retrieve your saved plan."
    });
  }
}

// -------------------- TOGGLE TASK COMPLETION --------------------

async function toggleTaskCompletion(req, res) {
  try {
    const planType = String(req.params.planType || "").toLowerCase();
    const taskId = req.params.taskId;
    const { completed } = req.body;

    if (!["today", "weekly"].includes(planType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan type."
      });
    }

    if (typeof completed !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "Completion status must be true or false."
      });
    }

    const plan = await Planner.findOne({
      userId: req.user.userId,
      planType
    });

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Plan not found."
      });
    }

    const eventExists = (plan.timetable || []).some(day =>
      (day.events || []).some(event =>
        event.id === taskId &&
        ["task", "meal"].includes(event.type)
      )
    );

    if (!eventExists) {
      return res.status(404).json({
        success: false,
        message: "Task or meal not found in this plan."
      });
    }

    if (completed) {
      await Planner.updateOne(
        { _id: plan._id },
        { $addToSet: { completedTaskIds: taskId } }
      );
    } else {
      await Planner.updateOne(
        { _id: plan._id },
        { $pull: { completedTaskIds: taskId } }
      );
    }

    const updatedPlan = await Planner.findById(plan._id);

    return res.status(200).json({
      success: true,
      message: completed
        ? "Activity marked as completed."
        : "Activity moved back to pending.",
      completedTaskIds: updatedPlan.completedTaskIds
    });

  } catch (error) {
    console.error("Task completion error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not update task completion."
    });
  }
}

// -------------------- TOGGLE WELLNESS PRIORITY --------------------

async function toggleWellnessPriority(req, res) {
  try {
    const wellnessId = String(req.params.wellnessId || "").trim();
    const { addressed } = req.body;

    if (!wellnessId || wellnessId.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Invalid wellness priority ID."
      });
    }

    if (typeof addressed !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "Addressed status must be true or false."
      });
    }

    const update = addressed
      ? { $addToSet: { addressedWellnessIds: wellnessId } }
      : { $pull: { addressedWellnessIds: wellnessId } };

    await Planner.updateMany(
      { userId: req.user.userId },
      update
    );

    const plans = await Planner.find({
      userId: req.user.userId
    })
      .select("addressedWellnessIds")
      .lean();

    const addressedWellnessIds = [
      ...new Set(
        plans.flatMap(plan => plan.addressedWellnessIds || [])
      )
    ];

    await Planner.updateMany(
      { userId: req.user.userId },
      { $set: { addressedWellnessIds } }
    );

    return res.status(200).json({
      success: true,
      message: addressed
        ? "Wellness priority marked as addressed."
        : "Wellness priority moved back to active focus.",
      addressedWellnessIds
    });

  } catch (error) {
    console.error("Wellness priority update error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not update wellness priority."
    });
  }
}

// -------------------- DISMISS POSTPONED TASK --------------------

async function dismissPostponedTask(req, res) {
  try {
    const planType = String(req.params.planType || "").toLowerCase();
    const taskId = String(req.params.taskId || "");

    if (!["today", "weekly"].includes(planType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan type."
      });
    }

    if (!taskId) {
      return res.status(400).json({
        success: false,
        message: "Task ID is required."
      });
    }

    const plan = await Planner.findOne({
      userId: req.user.userId,
      planType
    });

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Plan not found."
      });
    }

    const postponedTasks = Array.isArray(plan.postponedTasks)
      ? plan.postponedTasks
      : [];

    const taskExists = postponedTasks.some(
      task => String(task.id || task._id) === taskId
    );

    if (!taskExists) {
      return res.status(404).json({
        success: false,
        message: "Postponed task not found."
      });
    }

    plan.postponedTasks = postponedTasks.filter(
      task => String(task.id || task._id) !== taskId
    );

    plan.markModified("postponedTasks");
    await plan.save();

    return res.status(200).json({
      success: true,
      message: "Postponed task dismissed.",
      postponedTasks: plan.postponedTasks
    });

  } catch (error) {
    console.error("Dismiss postponed task error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not dismiss postponed task."
    });
  }
}

// -------------------- RESCHEDULE POSTPONED TASK --------------------

async function reschedulePostponedTask(req, res) {
  try {
    const planType = String(req.params.planType || "").toLowerCase();
    const taskId = String(req.params.taskId || "");

    const date = String(req.body?.date || "");
    const startTime = normalizeTime(req.body?.startTime);

    if (!["today", "weekly"].includes(planType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan type."
      });
    }

    if (!taskId) {
      return res.status(400).json({
        success: false,
        message: "Task ID is required."
      });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid date."
      });
    }

    const [year, month, dayNumber] = date.split("-").map(Number);

    if (!validateDate(year, month, dayNumber)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid calendar date."
      });
    }

    if (!startTime) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid start time."
      });
    }

    const plan = await Planner.findOne({
      userId: req.user.userId,
      planType
    });

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Plan not found."
      });
    }

    // The selected date must belong to this saved plan.
    if (date < String(plan.startDate).slice(0, 10) ||
        date > String(plan.endDate).slice(0, 10)) {
      return res.status(400).json({
        success: false,
        message: "Choose a date within this plan."
      });
    }

    const postponedTasks = Array.isArray(plan.postponedTasks)
      ? plan.postponedTasks
      : [];

    const taskIndex = postponedTasks.findIndex(
      task => String(task.id || task._id) === taskId
    );

    if (taskIndex === -1) {
      return res.status(404).json({
        success: false,
        message: "Postponed task not found."
      });
    }

    const task = postponedTasks[taskIndex];
    const duration = normalizeDuration(
      task.duration || task.durationMinutes
    );

    if (!duration) {
      return res.status(400).json({
        success: false,
        message: "This task has no valid duration. Update its duration before rescheduling."
      });
    }

    const startMinutes = timeToMinutes(startTime);
    const endMinutes = startMinutes + duration;

    if (endMinutes > 1440) {
      return res.status(400).json({
        success: false,
        message: "This task would extend past midnight. Please choose an earlier start time."
      });
    }

    const timetable = Array.isArray(plan.timetable)
      ? plan.timetable
      : [];

    const targetDay = timetable.find(
      item => String(item.date || "").slice(0, 10) === date
    );

    if (!targetDay) {
      return res.status(404).json({
        success: false,
        message: "The selected date is not available in this timetable."
      });
    }

    const events = Array.isArray(targetDay.events)
      ? targetDay.events
      : [];

    // Check for overlap with existing events, including overnight sleep.
    const conflict = events.some(event => {
      const existingStart = getEventStartMinutes(event);
      const existingEnd = getEventEndMinutes(event);

      if (
        existingStart === null ||
        existingEnd === null
      ) {
        return false;
      }

      return (
        startMinutes < existingEnd &&
        endMinutes > existingStart
      );
    });

    if (conflict) {
      return res.status(409).json({
        success: false,
        message: "That time overlaps with another activity. Please choose a different time."
      });
    }

    const newEvent = {
      id: `rescheduled-${taskId}-${Date.now()}`,
      title: task.title || task.name || "Rescheduled task",
      start: startTime,
      end: minutesToTime(endMinutes),
      startMinutes,
      endMinutes,
      durationMinutes: duration,
      type: "task",
      category: task.category || "Personal",
      priority: task.priority || "Medium",
      deadline: task.deadline || null,
      frequency: task.frequency || "Once",
      rescheduled: true
    };

    targetDay.events.push(newEvent);

    targetDay.events.sort((a, b) => {
      const aStart = getEventStartMinutes(a) ?? 0;
      const bStart = getEventStartMinutes(b) ?? 0;
      return aStart - bStart;
    });

    // Remove it from postponed tasks only after successful placement.
    plan.postponedTasks = postponedTasks.filter(
      item => String(item.id || item._id) !== taskId
    );

    plan.markModified("timetable");
    plan.markModified("postponedTasks");

    await plan.save();

    return res.status(200).json({
      success: true,
      message: "Task successfully rescheduled.",
      event: newEvent,
      timetable: plan.timetable,
      postponedTasks: plan.postponedTasks
    });

  } catch (error) {
    console.error("Reschedule postponed task error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not reschedule this task."
    });
  }
}

// -------------------- EXPORT --------------------

module.exports = {
  analyzeRoutine,
  generateAndSavePlanner,
  getSavedPlan,
  toggleTaskCompletion,
  toggleWellnessPriority,
  dismissPostponedTask,
  reschedulePostponedTask
};
