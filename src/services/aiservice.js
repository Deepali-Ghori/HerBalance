import Task from '../models/Task.js';
import HouseholdTask from '../models/HouseholdTask.js';

export async function generateAssistantResponse({ user, message, date }) {
  const targetDate = date ? new Date(date) : new Date();
  const start = new Date(targetDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(targetDate);
  end.setHours(23, 59, 59, 999);

  const dayTasks = await Task.find({
    user: user._id,
    scheduledFor: { $gte: start, $lte: end },
  }).sort({ scheduledFor: 1 });

  const householdTasks = user.familyGroup
    ? await HouseholdTask.find({ familyGroup: user.familyGroup, status: 'pending' })
    : [];

  const totalPlannedMinutes = dayTasks.reduce((sum, t) => sum + (t.estimatedMinutes || 30), 0);
  const lower = (message || '').toLowerCase();

  const suggestions = [];

  if (dayTasks.length > 0) {
    const flexible = dayTasks.filter((t) => t.isFlexible && t.priority !== 'high');
    if (flexible.length > 0) {
      suggestions.push({
        action: 'reschedule',
        text: `You can move "${flexible[0].title}" (${flexible[0].estimatedMinutes} mins) to another day if your fixed commitments run long.`,
      });
    }
  }

  if (householdTasks.length > 0) {
    suggestions.push({
      action: 'redistribute',
      text: `You have ${householdTasks.length} pending household task(s) like "${householdTasks[0].title}"—consider assigning or sharing them in your household group.`,
    });
  }

  suggestions.push({
    action: 'protect',
    text: 'Keep at least 20–30 minutes for a proper meal and a short break before diving into late-evening tasks.',
  });

  let reply = '';
  if (lower.includes('meal') || lower.includes('dinner') || lower.includes('cook')) {
    reply =
      'For a time-friendly meal, consider a one-pot khichdi, dal-chawal with sautéed veggies, or roti-sabzi with pre-chopped ingredients. Would you like to assign dinner prep or keep it quick so you have rest time?';
  } else if (lower.includes('health') || lower.includes('period') || lower.includes('sleep') || lower.includes('tired')) {
    reply =
      'Consistent sleep, regular meals, hydration, and gentle movement support day-to-day energy—and if you notice persistent pain, unusual bleeding, or ongoing exhaustion, please consult a qualified doctor. This guidance is informational and not a medical diagnosis.';
  } else {
    reply = `You currently have ${dayTasks.length} scheduled task(s) totaling about ${
      Math.round((totalPlannedMinutes / 60) * 10) / 10
    } hours. I can help you prioritize what must happen today, shift flexible tasks, or share household chores.`;
  }

  return {
    reply,
    contextSummary: {
      tasksCount: dayTasks.length,
      estimatedHours: Number((totalPlannedMinutes / 60).toFixed(1)),
      pendingHouseholdTasks: householdTasks.length,
    },
    suggestions,
  };
}