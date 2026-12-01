import express from 'express';
import {
  createTask,
  getTasks,
  updateTask,
  deleteTask,
  smartReschedule,
  autoPlanTasks,
} from '../controller/task.controller.js';
import { protect } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(protect);
router.route('/').get(getTasks).post(createTask);
router.post('/smart-reschedule', smartReschedule);
router.post('/auto-plan', autoPlanTasks);
router.route('/:id').put(updateTask).delete(deleteTask);

export default router;