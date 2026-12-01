import Task from '../models/Task.js';

const getDayRange = (dateInput) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateInput).trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    return {
      start: new Date(Date.UTC(year, month, day, 0, 0, 0, 0)),
      end: new Date(Date.UTC(year, month, day, 23, 59, 59, 999)),
    };
  }

  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const start = new Date(d);
  start.setHours(0, 0, 0, 0);
  const end = new Date(d);
  end.setHours(23, 59, 59, 999);
  return { start, end };
};

export const createTask = async (req, res) => {
  try {
    const { title, category, priority, estimatedMinutes, scheduledFor, isFlexible, notes } =
      req.body || {};
    if (!title || !category || !scheduledFor) {
      return res.status(400).json({ message: 'title, category, and scheduledFor are required' });
    }

    const parsedDate = new Date(scheduledFor);
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ message: 'Invalid scheduledFor date' });
    }

    const task = await Task.create({
      user: req.user._id,
      title: title.trim(),
      category,
      priority,
      estimatedMinutes,
      scheduledFor: parsedDate,
      isFlexible,
      notes,
    });

    res.status(201).json({ task });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: error.message });
  }
};

export const getTasks = async (req, res) => {
  try {
    const filter = { user: req.user._id };
    if (req.query.category) filter.category = req.query.category;
    if (req.query.status) filter.status = req.query.status;

    if (req.query.date) {
      const range = getDayRange(req.query.date);
      if (!range) {
        return res.status(400).json({ message: 'Invalid date query parameter' });
      }
      filter.scheduledFor = { $gte: range.start, $lte: range.end };
    }

    const tasks = await Task.find(filter).sort({ scheduledFor: 1, createdAt: -1 });
    res.json({ tasks });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateTask = async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
    if (!task) return res.status(404).json({ message: 'Task not found' });

    const updatable = [
      'title',
      'category',
      'priority',
      'estimatedMinutes',
      'actualMinutes',
      'scheduledFor',
      'isFlexible',
      'status',
      'notes',
    ];
    for (const key of updatable) {
      if (req.body?.[key] !== undefined) task[key] = req.body[key];
    }

    await task.save();
    res.json({ task });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: error.message });
  }
};

export const deleteTask = async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!task) return res.status(404).json({ message: 'Task not found' });
    res.json({ message: 'Task deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const smartReschedule = async (req, res) => {
  try {
    const { overrunTaskId, extraMinutes = 30, apply = false } = req.body || {};
    const parsedExtra = Number(extraMinutes);
    if (!Number.isFinite(parsedExtra) || parsedExtra <= 0) {
      return res.status(400).json({ message: 'extraMinutes must be a positive number' });
    }

    const overrunTask = overrunTaskId
      ? await Task.findOne({ _id: overrunTaskId, user: req.user._id })
      : null;

    if (overrunTask) {
      overrunTask.actualMinutes =
        (overrunTask.actualMinutes || overrunTask.estimatedMinutes || 0) + parsedExtra;
      overrunTask.status = 'completed';
      if (apply) {
        await overrunTask.save();
      }
    }

    const baseTime = overrunTask ? new Date(overrunTask.scheduledFor) : new Date();
    const dayEnd = new Date(baseTime);
    dayEnd.setHours(22, 0, 0, 0);

    const upcomingTasks = await Task.find({
      user: req.user._id,
      status: 'pending',
      scheduledFor: { $gte: baseTime, $lte: dayEnd },
    }).sort({ scheduledFor: 1 });

    const shiftMs = parsedExtra * 60 * 1000;
    const adjustments = [];

    for (const t of upcomingTasks) {
      const currentStart = new Date(t.scheduledFor);
      const proposedStart = new Date(currentStart.getTime() + shiftMs);

      if (proposedStart <= dayEnd) {
        adjustments.push({
          taskId: t._id,
          title: t.title,
          from: currentStart,
          to: proposedStart,
          suggestion: 'shift_later_today',
        });
        if (apply) {
          t.scheduledFor = proposedStart;
          await t.save();
        }
      } else if (t.isFlexible && t.priority !== 'high') {
        const nextDay = new Date(currentStart);
        nextDay.setDate(nextDay.getDate() + 1);
        nextDay.setHours(10, 0, 0, 0);
        adjustments.push({
          taskId: t._id,
          title: t.title,
          from: currentStart,
          to: nextDay,
          suggestion: 'move_to_tomorrow',
        });
        if (apply) {
          t.scheduledFor = nextDay;
          t.status = 'postponed';
          await t.save();
        }
      } else {
        adjustments.push({
          taskId: t._id,
          title: t.title,
          from: currentStart,
          to: currentStart,
          suggestion: 'keep_priority_and_shorten_or_delegate',
        });
      }
    }

    res.json({
      applied: Boolean(apply),
      extraMinutes: parsedExtra,
      adjustments,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const autoPlanTasks = async (req, res) => {
  try {
    const { date, tasks = [], save = false } = req.body || {};
    if (!date || !Array.isArray(tasks) || tasks.length === 0) {
      return res
        .status(400)
        .json({ message: 'date (YYYY-MM-DD) and a non-empty tasks array are required' });
    }

    const range = getDayRange(date);
    if (!range) {
      return res.status(400).json({ message: 'Invalid date format; expected YYYY-MM-DD' });
    }

    const workStart = req.user?.routine?.workStartHour ?? 9;
    const meTimeTarget = req.user?.routine?.targetMeTimeMinutes ?? 60;

    const existingTasks = await Task.find({
      user: req.user._id,
      scheduledFor: { $gte: range.start, $lte: range.end },
    }).sort({ scheduledFor: 1 });

    const toMins = (h, m = 0) => h * 60 + m;
    const dayLimit = toMins(22, 0) - meTimeTarget;

    const busy = [
      { start: toMins(13, 0), end: toMins(13, 45), label: 'Lunch break' },
      { start: toMins(20, 0), end: toMins(20, 45), label: 'Dinner break' },
      { start: dayLimit, end: toMins(22, 0), label: 'Protected Me-Time / Wind-down' },
    ];

    for (const t of existingTasks) {
      const d = new Date(t.scheduledFor);
      const start = d.getUTCHours() * 60 + d.getUTCMinutes();
      busy.push({ start, end: start + (t.estimatedMinutes || 30), label: t.title });
    }

    const priorityRank = { high: 1, medium: 2, low: 3 };
    const sorted = [...tasks].sort(
      (a, b) => (priorityRank[a.priority] || 2) - (priorityRank[b.priority] || 2)
    );

    const planned = [];
    const overflow = [];

    for (const item of sorted) {
      if (!item?.title) continue;
      const duration = Number(item.estimatedMinutes) || 30;
      const preferredStart = item.category === 'office' ? toMins(workStart, 0) : toMins(7, 30);

      let cursor = preferredStart;
      let placedStart = null;

      while (cursor + duration <= dayLimit) {
        const conflict = busy.find((b) => cursor < b.end && cursor + duration > b.start);
        if (!conflict) {
          placedStart = cursor;
          break;
        }
        cursor = conflict.end + 10;
      }

      if (placedStart === null) {
        overflow.push({
          ...item,
          reason: 'No free slot left without cutting into meals or rest',
        });
        continue;
      }

      busy.push({ start: placedStart, end: placedStart + duration, label: item.title });

      const hh = String(Math.floor(placedStart / 60)).padStart(2, '0');
      const mm = String(placedStart % 60).padStart(2, '0');
      const scheduledFor = new Date(`${date}T${hh}:${mm}:00.000Z`);

      const docPayload = {
        user: req.user._id,
        title: item.title.trim(),
        category: item.category || 'personal',
        priority: item.priority || 'medium',
        estimatedMinutes: duration,
        scheduledFor,
        isFlexible: item.isFlexible ?? true,
        notes: item.notes || '',
      };

      if (save) {
        const created = await Task.create(docPayload);
        planned.push(created);
      } else {
        planned.push(docPayload);
      }
    }

    return res.json({
      date,
      saved: Boolean(save),
      protectedWindows: [
        '13:00-13:45 Lunch',
        '20:00-20:45 Dinner',
        `Last ${meTimeTarget}m before 22:00 Rest`,
      ],
      planned,
      overflow,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};