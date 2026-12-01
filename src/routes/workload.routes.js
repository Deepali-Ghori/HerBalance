import express from 'express';
import { getWorkloadReport, askAssistant } from '../controller/workload.controller.js';
import { protect } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(protect);
router.get('/report', getWorkloadReport);
router.post('/assistant', askAssistant);

export default router;