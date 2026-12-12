
"use strict";

const express = require("express");
const router = express.Router();

const {
  analyzeRoutine,
  generateAndSavePlanner,
  getSavedPlan,
  toggleTaskCompletion,
  toggleWellnessPriority,
  dismissPostponedTask,
  reschedulePostponedTask
} = require("../controllers/plannerController");

const { protect } = require("../middleware/authMiddleware");

// Analyze user routine
router.post("/analyze", analyzeRoutine);

// Generate and save Today or Weekly plan
router.post("/generate", protect, generateAndSavePlanner);

// Mark wellness priority addressed / active again
router.patch(
  "/wellness/:wellnessId/toggle",
  protect,
  toggleWellnessPriority
);

// Dismiss a postponed task
router.patch(
  "/:planType/postponed/:taskId/dismiss",
  protect,
  dismissPostponedTask
);

// Reschedule a postponed task
router.patch(
  "/:planType/postponed/:taskId/reschedule",
  protect,
  reschedulePostponedTask
);

// Mark a task or meal completed / pending
router.patch(
  "/:planType/tasks/:taskId/toggle",
  protect,
  toggleTaskCompletion
);

// Retrieve saved Today or Weekly plan
router.get("/:planType", protect, getSavedPlan);

module.exports = router;
