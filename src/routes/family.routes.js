import express from 'express';
import {
  createFamilyGroup,
  addMember,
  getGroupOverview,
  createHouseholdTask,
  updateHouseholdTask,
  addGroceryItem,
  toggleGroceryItem,
} from '../controller/family.controller.js';
import { protect } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(protect);
router.post('/group', createFamilyGroup);
router.get('/group', getGroupOverview);
router.get('/group/:groupId', getGroupOverview);
router.post('/group/:groupId/members', addMember);

router.post('/tasks', createHouseholdTask);
router.put('/tasks/:taskId', updateHouseholdTask);

router.post('/group/:groupId/groceries', addGroceryItem);
router.patch('/group/:groupId/groceries/:itemId/toggle', toggleGroceryItem);

export default router;