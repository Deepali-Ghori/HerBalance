import FamilyGroup from '../models/FamilyGroup.js';
import HouseholdTask from '../models/HouseholdTask.js';
import User from '../models/User.js';

const isGroupMember = (group, userId) => {
  if (!group || !userId) return false;
  const uid = String(userId);
  if (String(group.createdBy) === uid) return true;
  return (group.members || []).some((m) => m.userId && String(m.userId) === uid);
};

const findAccessibleGroup = async (groupId, userId) => {
  const group = await FamilyGroup.findById(groupId);
  if (!group) return { error: { status: 404, message: 'Family group not found' } };
  if (!isGroupMember(group, userId)) {
    return { error: { status: 403, message: 'Not authorized for this household group' } };
  }
  return { group };
};

const normalizeAssignee = (group, assignedTo) => {
  const cleaned = String(assignedTo).trim();
  if (!cleaned) return { error: 'assignedTo is required' };
  if (cleaned.toLowerCase() === 'shared') {
    return { value: 'Shared' };
  }
  const matched = (group.members || []).find(
    (m) => m.name && m.name.toLowerCase() === cleaned.toLowerCase()
  );
  if (!matched) {
    const names = (group.members || []).map((m) => m.name).join(', ');
    return {
      error: `assignedTo must be "Shared" or a valid group member (${names || 'none'})`,
    };
  }
  return { value: matched.name };
};

export const createFamilyGroup = async (req, res) => {
  try {
    const { name, members = [] } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Group name is required' });
    }

    const extraMembers = Array.isArray(members)
      ? members
          .filter((m) => m && m.name && String(m.name).trim())
          .map((m) => ({
            name: String(m.name).trim(),
            relation: m.relation || 'Family Member',
            userId: m.userId || null,
          }))
      : [];

    const initialMembers = [
      { name: req.user.name, relation: 'Self', userId: req.user._id },
      ...extraMembers,
    ];

    const group = await FamilyGroup.create({
      name: String(name).trim(),
      createdBy: req.user._id,
      members: initialMembers,
    });

    req.user.familyGroup = group._id;
    await req.user.save();

    return res.status(201).json({ group });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: error.message });
  }
};

export const addMember = async (req, res) => {
  try {
    const { name, relation, memberEmail } = req.body || {};
    const { group, error } = await findAccessibleGroup(req.params.groupId, req.user._id);
    if (error) return res.status(error.status).json({ message: error.message });

    let linkedUser = null;
    if (memberEmail) {
      linkedUser = await User.findOne({ email: String(memberEmail).toLowerCase().trim() });
      if (linkedUser) {
        linkedUser.familyGroup = group._id;
        await linkedUser.save();

        const existingIndex = group.members.findIndex(
          (m) => m.userId && String(m.userId) === String(linkedUser._id)
        );
        if (existingIndex !== -1) {
          if (name && String(name).trim()) group.members[existingIndex].name = String(name).trim();
          if (relation) group.members[existingIndex].relation = relation;
          await group.save();
          return res.json({ group });
        }
      }
    }

    const finalName = (name && String(name).trim()) || linkedUser?.name;
    if (!finalName) {
      return res.status(400).json({ message: 'Member name or valid memberEmail is required' });
    }

    group.members.push({
      name: finalName,
      relation: relation || 'Family Member',
      userId: linkedUser?._id || null,
    });

    await group.save();
    return res.json({ group });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    return res.status(500).json({ message: err.message });
  }
};

export const getGroupOverview = async (req, res) => {
  try {
    const groupId = req.params.groupId || req.user.familyGroup;
    if (!groupId) return res.status(404).json({ message: 'No household group found' });

    const { group, error } = await findAccessibleGroup(groupId, req.user._id);
    if (error) return res.status(error.status).json({ message: error.message });

    const tasks = await HouseholdTask.find({ familyGroup: group._id }).sort({ dueDate: 1 });
    return res.json({ group, tasks });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const createHouseholdTask = async (req, res) => {
  try {
    const body = req.body || {};
    const groupId = body.familyGroupId || req.user.familyGroup;
    if (!groupId) {
      return res.status(400).json({ message: 'Join or create a household group first' });
    }

    const { group, error } = await findAccessibleGroup(groupId, req.user._id);
    if (error) return res.status(error.status).json({ message: error.message });

    const { title, type, assignedTo, estimatedMinutes, recurring, dueDate } = body;
    if (!title || !assignedTo) {
      return res.status(400).json({ message: 'title and assignedTo are required' });
    }

    const assignee = normalizeAssignee(group, assignedTo);
    if (assignee.error) {
      return res.status(400).json({ message: assignee.error });
    }

    const task = await HouseholdTask.create({
      familyGroup: group._id,
      createdBy: req.user._id,
      title: String(title).trim(),
      type,
      assignedTo: assignee.value,
      estimatedMinutes,
      recurring,
      dueDate,
    });

    return res.status(201).json({ task });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    return res.status(500).json({ message: err.message });
  }
};

export const updateHouseholdTask = async (req, res) => {
  try {
    const body = req.body || {};
    const task = await HouseholdTask.findById(req.params.taskId);
    if (!task) return res.status(404).json({ message: 'Household task not found' });

    const { group, error } = await findAccessibleGroup(task.familyGroup, req.user._id);
    if (error) return res.status(error.status).json({ message: error.message });

    if (body.assignedTo !== undefined) {
      const assignee = normalizeAssignee(group, body.assignedTo);
      if (assignee.error) {
        return res.status(400).json({ message: assignee.error });
      }
      body.assignedTo = assignee.value;
    }

    const allowed = ['title', 'type', 'assignedTo', 'estimatedMinutes', 'recurring', 'dueDate', 'status'];
    for (const k of allowed) {
      if (body[k] !== undefined) task[k] = body[k];
    }

    await task.save();
    return res.json({ task });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    return res.status(500).json({ message: err.message });
  }
};

export const addGroceryItem = async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.item || !String(body.item).trim()) {
      return res.status(400).json({ message: 'item is required' });
    }

    const groupId = req.params.groupId || req.user.familyGroup;
    if (!groupId) return res.status(404).json({ message: 'No household group found' });

    const { group, error } = await findAccessibleGroup(groupId, req.user._id);
    if (error) return res.status(error.status).json({ message: error.message });

    group.groceryList.push({
      item: String(body.item).trim(),
      quantity: body.quantity || '1 unit',
      addedBy: req.user.name,
    });

    await group.save();
    return res.status(201).json({ groceryList: group.groceryList });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    return res.status(500).json({ message: err.message });
  }
};

export const toggleGroceryItem = async (req, res) => {
  try {
    const { group, error } = await findAccessibleGroup(req.params.groupId, req.user._id);
    if (error) return res.status(error.status).json({ message: error.message });

    const entry = group.groceryList.id(req.params.itemId);
    if (!entry) return res.status(404).json({ message: 'Grocery item not found' });

    entry.purchased = !entry.purchased;
    await group.save();
    return res.json({ groceryList: group.groceryList });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};