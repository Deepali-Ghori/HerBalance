
"use strict";

const mongoose = require("mongoose");

const plannerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    planType: {
      type: String,
      enum: ["today", "weekly"],
      required: true
    },

    startDate: {
      type: String,
      required: true
    },

    endDate: {
      type: String,
      required: true
    },

    timetable: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },

    postponedTasks: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },

    warnings: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },

    completedTaskIds: {
      type: [String],
      default: []
    },

    dietSuggestions: {
      type: mongoose.Schema.Types.Mixed,
      default: []
    },

    dailyPreparation: {
      type: mongoose.Schema.Types.Mixed,
      default: []
    },

    wellness: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },

    // Shared wellness priorities addressed by the user
    addressedWellnessIds: {
      type: [String],
      default: []
    }
  },
  {
    timestamps: true
  }
);

plannerSchema.index(
  { userId: 1, planType: 1 },
  { unique: true }
);

const Planner = mongoose.model("Planner", plannerSchema);

module.exports = Planner;
