import HealthLog from '../models/HealthLog.js';

const buildAwarenessNotes = (log) => {
  const flags = [];
  if (typeof log.sleepHours === 'number' && log.sleepHours < 6) {
    flags.push('Low sleep logged today—consider protecting earlier rest tonight.');
  }
  if (log.stressLevel >= 8 || log.mood === 'overwhelmed') {
    flags.push('High stress or overwhelm noted—try a short pause, breathing break, or lighter evening plan.');
  }
  return flags;
};

export const upsertHealthLog = async (req, res) => {
  try {
    const body = { ...(req.body || {}) };
    delete body._id;

    const date = body.date || new Date().toISOString().slice(0, 10);
    const updates = {
      ...body,
      date,
      user: req.user._id,
    };

    const log = await HealthLog.findOneAndUpdate(
      { user: req.user._id, date },
      { $set: updates },
      { new: true, upsert: true, runValidators: true }
    );

    return res.json({
      log,
      awarenessNotes: buildAwarenessNotes(log),
      disclaimer: 'Health logs support personal awareness and do not provide medical diagnosis.',
    });
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: error.message });
  }
};

export const getHealthLogs = async (req, res) => {
  try {
    const parsedDays = Number(req.query.days);
    const limit = Number.isFinite(parsedDays) && parsedDays > 0 ? Math.min(parsedDays, 365) : 14;

    const logs = await HealthLog.find({ user: req.user._id })
      .sort({ date: -1 })
      .limit(limit);

    const totalMeTimeMinutes = logs.reduce((sum, l) => sum + (l.meTimeMinutes || 0), 0);
    return res.json({ logs, totalMeTimeMinutes });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const updateHealthLog = async (req, res) => {
  try {
    const log = await HealthLog.findOne({ _id: req.params.id, user: req.user._id });
    if (!log) return res.status(404).json({ message: 'Health log not found' });

    const body = req.body || {};
    const updatable = [
      'date',
      'sleepHours',
      'meTimeMinutes',
      'energyLevel',
      'stressLevel',
      'mood',
      'cyclePhase',
      'notes',
    ];

    for (const key of updatable) {
      if (body[key] !== undefined) log[key] = body[key];
    }

    await log.save();
    return res.json({
      log,
      awarenessNotes: buildAwarenessNotes(log),
      disclaimer: 'Health logs support personal awareness and do not provide medical diagnosis.',
    });
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: error.message });
  }
};

export const deleteHealthLog = async (req, res) => {
  try {
    const log = await HealthLog.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!log) return res.status(404).json({ message: 'Health log not found' });
    return res.json({ message: 'Health log deleted' });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid health log ID' });
    }
    return res.status(500).json({ message: error.message });
  }
};