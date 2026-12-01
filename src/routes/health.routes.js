import express from 'express';
import {
  upsertHealthLog,
  getHealthLogs,
  updateHealthLog,
  deleteHealthLog,
} from '../controller/health.controller.js';
import { protect } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(protect);
router.route('/').get(getHealthLogs).post(upsertHealthLog);
router.route('/:id').put(updateHealthLog).delete(deleteHealthLog);

export default router;