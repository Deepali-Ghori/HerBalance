import Task from '../models/Task.js';
import HouseholdTask from '../models/HouseholdTask.js';
import HealthLog from '../models/HealthLog.js';

function getDateRange(days = 7) {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - (days - 1));
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

export async function analyzeWorkload(user, days = 7) {
  const { start, end } = getDateRange(days);

  const tasks = await Task.find({
    user: user._id,
    scheduledFor: { $gte: start, $lte: end },
  });

  const householdTasks = user.familyGroup
    ? await HouseholdTask.find({
        familyGroup: user.familyGroup,
        dueDate: { $gte: start, $lte: end },
      })
    : [];

  const healthLogs = await HealthLog.find({
    user: user._id,
  })
    .sort({ date: -1 })
    .limit(days);

  let paidWorkMinutes = 0;
  let unpaidTaskMinutes = 0;
  let personalActivityMinutes = 0;

  for (const t of tasks) {
    const mins = t.actualMinutes ?? t.estimatedMinutes;
    if (t.category === 'office') paidWorkMinutes += mins;
    else if (t.category === 'household') unpaidTaskMinutes += mins;
    else personalActivityMinutes += mins;
  }

  let userAssignedHouseholdMinutes = 0;
  let sharedOrOthersMinutes = 0;
  const userFirstName = user.name.split(' ')[0].toLowerCase();

  for (const ht of householdTasks) {
    const assignee = (ht.assignedTo || '').toLowerCase();
    if (assignee === 'user' || assignee === userFirstName) {
      unpaidTaskMinutes += ht.estimatedMinutes;
      userAssignedHouseholdMinutes += ht.estimatedMinutes;
    } else {
      sharedOrOthersMinutes += ht.estimatedMinutes;
    }
  }

  const totalLoggedMeTime = healthLogs.reduce((acc, log) => acc + (log.meTimeMinutes || 0), 0);
  const totalMeTimeMinutes = personalActivityMinutes + totalLoggedMeTime;

  const sleepEntries = healthLogs.filter((l) => typeof l.sleepHours === 'number');
  const avgSleepHours = sleepEntries.length
    ? Number(
        (sleepEntries.reduce((acc, l) => acc + l.sleepHours, 0) / sleepEntries.length).toFixed(1)
      )
    : null;

  const avgStress = healthLogs.length
    ? Number(
        (healthLogs.reduce((acc, l) => acc + (l.stressLevel || 5), 0) / healthLogs.length).toFixed(1)
      )
    : null;

  const totalWorkloadHours = Number(((paidWorkMinutes + unpaidTaskMinutes) / 60).toFixed(1));
  const avgDailyWorkloadHours = Number((totalWorkloadHours / days).toFixed(1));
  const targetSleep = user.routine?.targetSleepHours || 7.5;

  const isOverloaded =
    avgDailyWorkloadHours >= 10 ||
    (avgSleepHours !== null && avgSleepHours < targetSleep - 1 && avgDailyWorkloadHours >= 8) ||
    (avgStress !== null && avgStress >= 7.5);

  const suggestions = {
    redistribute: [],
    reschedule: [],
    protect: [],
  };

  if (userAssignedHouseholdMinutes > 0 && sharedOrOthersMinutes < userAssignedHouseholdMinutes * 0.5) {
    suggestions.redistribute.push(
      'A large share of logged household tasks is assigned to you. Consider shifting recurring cooking, laundry, or grocery runs to other household members or marking them Shared.'
    );
  } else if (!user.familyGroup && unpaidTaskMinutes > 0) {
    suggestions.redistribute.push(
      'Create a household group to share recurring chores with family members instead of carrying them solo.'
    );
  }

  const flexiblePending = tasks.filter((t) => t.status === 'pending' && t.isFlexible);
  if (isOverloaded || flexiblePending.length > 3) {
    suggestions.reschedule.push(
      'Move flexible non-urgent tasks to lower-load days or shorter blocks rather than letting them pile up as overdue.'
    );
  }

  if (avgSleepHours !== null && avgSleepHours < targetSleep) {
    suggestions.protect.push(
      `Your recent sleep average (${avgSleepHours}h) is below your ${targetSleep}h goal. Set a firm wind-down cutoff tonight.`
    );
  }

  const targetWeeklyMeTime = (user.routine?.targetMeTimeMinutes || 60) * days;
  if (totalMeTimeMinutes < targetWeeklyMeTime * 0.6) {
    suggestions.protect.push(
      `Personal time (${Math.round((totalMeTimeMinutes / 60) * 10) / 10}h over ${days}d) is running low. Block short, protected rest or movement windows.`
    );
  }

  if (suggestions.redistribute.length === 0) {
    suggestions.redistribute.push('Keep reviewing household task assignments weekly so responsibilities stay balanced.');
  }
  if (suggestions.reschedule.length === 0) {
    suggestions.reschedule.push('Leave buffer slots between meetings and evening chores to absorb delays smoothly.');
  }
  if (suggestions.protect.length === 0) {
    suggestions.protect.push('Keep your meal breaks, hydration, and rest blocks non-negotiable on busy days.');
  }

  return {
    periodDays: days,
    summary: {
      paidWorkHours: Number((paidWorkMinutes / 60).toFixed(1)),
      unpaidWorkHours: Number((unpaidTaskMinutes / 60).toFixed(1)),
      personalAndMeTimeHours: Number((totalMeTimeMinutes / 60).toFixed(1)),
      avgDailyWorkloadHours,
      avgSleepHours,
      avgStress,
      isOverloaded,
    },
    suggestions,
  };
}