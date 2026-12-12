
"use strict";

function submitHealthCheckin(req, res) {
  try {
    const {
      sleepHours,
      stress,
      mood,
      energy,
      waterLitres,
      dietQuality,
      unwell
    } = req.body;

    const sleep = Number(sleepHours);
    const stressLevel = Number(stress);
    const water = Number(waterLitres);

    if (
      !Number.isFinite(sleep) || sleep < 0 || sleep > 24 ||
      !Number.isFinite(stressLevel) || stressLevel < 1 || stressLevel > 10 ||
      !Number.isFinite(water) || water < 0 || water > 15
    ) {
      return res.status(400).json({
        success: false,
        message: "Please check your sleep, stress and water intake values."
      });
    }

    let mode = "normal";
    const suggestions = [];

    if (unwell || String(energy).toLowerCase() === "exhausted") {
      mode = "recovery";
      suggestions.push("Keep only essential tasks in your schedule.");
      suggestions.push("Include extra rest and avoid overloading your day.");
    } else if (
      sleep < 6 ||
      stressLevel >= 8 ||
      String(energy).toLowerCase() === "low"
    ) {
      mode = "light";
      suggestions.push("Reduce the number of demanding tasks today.");
      suggestions.push("Take short breaks between focused work sessions.");
    }

    if (sleep < 7) {
      suggestions.push("Try to protect enough time for sleep tonight.");
    }

    if (water < 2) {
      suggestions.push("Add regular water reminders during the day.");
    }

    if (String(dietQuality).toLowerCase() === "poor") {
      suggestions.push("Plan balanced meals and a nutritious snack.");
    }

    if (String(mood).toLowerCase() === "stressed") {
      suggestions.push("Add a short relaxation break.");
    }

    return res.json({
      success: true,
      mode,
      suggestions,
      plannerProfile: {
        sleepHours: sleep,
        stress: stressLevel,
        mood: mood || "not provided",
        energy: energy || "normal",
        waterLitres: water,
        unwell: Boolean(unwell)
      }
    });

  } catch (error) {
    console.error("Health check-in error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not process the health check-in."
    });
  }
}

module.exports = { submitHealthCheckin };
