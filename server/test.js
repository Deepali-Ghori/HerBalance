const assert = require("assert");
const { handleGenerate, generatePlan, validateInput } = require("./planner/scheduler");

const base = () => ({
  startDate: "2026-12-07", planningDays: 7,
  profile: { wake: "06:00", sleep: "22:30", diet: "veg", avoid: ["nuts"], movementEveryMin: 30,
             meals: { breakfast: "08:00", lunch: "13:00", dinner: "20:00" } },
  fixed: [
    { name: "Travel", start: "08:30", end: "09:30", days: "weekdays" },
    { name: "Office", start: "09:30", end: "13:00", days: "weekdays", sitting: true },
    { name: "Office", start: "13:30", end: "17:30", days: "weekdays", sitting: true },
    { name: "Travel home", start: "17:30", end: "18:30", days: "weekdays" }],
  tasks: [
    { title: "Cook and pack lunch", minutes: 45, priority: "High", category: "Household", owner: "shared", frequency: "Daily", when: "morning" },
    { title: "Study", minutes: 60, priority: "Medium", category: "Study", owner: "me", frequency: "Alternate days", when: "evening" },
    { title: "Laundry", minutes: 40, priority: "Low", category: "Household", owner: "me", frequency: "Weekly", dayOfWeek: "Sat" },
    { title: "Pay bill", minutes: 15, priority: "Medium", category: "Personal", owner: "me", frequency: "Once", deadline: "2026-12-08" },
    { title: "Clean fridge", minutes: 30, priority: "Low", category: "Household", owner: "delegate", frequency: "Once" }],
  medicines: [{ name: "Vitamin D (as advised)", time: "09:00" }],
  today: { energy: "Moderate", condition: "Healthy" }
});

const run = b => { const r = handleGenerate(b); assert(!r.error, r.error); return r.data; };
const flat = d => d.days.flatMap(x => x.activities.map(a => `${x.date} ${a.startTime} ${a.title}`));

// 1. Normal week
let d = run(base());
assert.equal(d.days.length, 7);
assert(flat(d).some(s => s.includes("Pay bill")), "once task with deadline placed");
assert(!d.days.some(x => x.activities.some(a => /nut/i.test(a.title))), "nuts avoided");
assert(d.days[0].reminders.length > 0, "movement reminders on a working day");
assert(d.days[0].needsHelp.includes("Clean fridge"), "delegated task listed");
assert(d.days.filter(x => x.activities.some(a => a.title === "Laundry")).length === 1, "weekly task once");
assert.equal(d.days.filter(x => x.activities.some(a => a.title === "Study")).length, 4, "alternate days");
console.log("day 1:", d.days[0].activities.map(a => a.startTime + " " + a.title).join(" | "));

// 2. Modes
for (const [cond, en, mode] of [["Unwell", "Moderate", "rest"], ["Healthy", "Exhausted", "rest"], ["Tired", "Moderate", "light"], ["Healthy", "Low", "light"]]) {
  const b = base(); b.today = { energy: en, condition: cond };
  const r = run(b);
  assert.equal(r.mode, mode);
  if (mode === "rest") {
    assert.equal(r.days[0].reminders.length, 0, "no movement reminders when unwell");
    assert(!r.days[0].activities.some(a => a.title === "Walk or stretch"), "no exercise when unwell");
    assert(r.days[0].postponed.some(p => p.title === "Pay bill") || r.days[0].activities.some(a => a.title === "Pay bill"));
  }
}

// 3. Emergency works even with an empty form
const em = handleGenerate({ today: { emergency: true } });
assert(em.data.emergency && em.data.message.includes("112"));

// 4. Replan from now
const rp = base(); rp.planningDays = 1; rp.today.fromTime = "15:00";
const rd = run(rp);
assert(rd.days[0].activities.every(a => a.startTime >= "15:00" || a.endTime > "15:00"), "nothing planned in the past");

// 5. Bad input is rejected with clear messages
assert(handleGenerate({}).error);
const bad = base(); bad.profile.sleep = "05:00";
assert(/later than wake/.test(handleGenerate(bad).error));
const bad2 = base(); bad2.tasks[0].minutes = "abc";
assert(/minutes/.test(handleGenerate(bad2).error));
const bad3 = base(); bad3.startDate = "2026-02-31";
assert(handleGenerate(bad3).error);

// 6. Overload is reported, and impossible tasks are listed, not forced in
const ov = base(); ov.planningDays = 1;
ov.tasks = Array.from({ length: 12 }, (_, i) => ({ title: "Big " + i, minutes: 120, priority: "Medium", frequency: "Daily" }));
const od = run(ov);
assert(od.days[0].warnings.some(w => /free/.test(w)));
assert(od.days[0].postponed.length > 0);

// 7. Fuzz: random inputs must never overlap or run past bedtime (generatePlan throws if they do)
let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const pick = a => a[Math.floor(rnd() * a.length)];
const hhmm = m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
for (let n = 0; n < 400; n++) {
  const wake = 300 + Math.floor(rnd() * 240), sleep = 1200 + Math.floor(rnd() * 240);
  const b = {
    startDate: "2026-12-07", planningDays: 1 + Math.floor(rnd() * 10),
    profile: { wake: hhmm(wake), sleep: hhmm(sleep), diet: pick(["veg", "egg", "vegan", "nonveg"]), avoid: [], movementEveryMin: 15 + Math.floor(rnd() * 100),
               meals: { breakfast: hhmm(420 + Math.floor(rnd() * 120)), lunch: hhmm(720 + Math.floor(rnd() * 120)), dinner: hhmm(1080 + Math.floor(rnd() * 150)) } },
    fixed: Array.from({ length: Math.floor(rnd() * 5) }, () => { const s = 360 + Math.floor(rnd() * 800); return { name: "F", start: hhmm(s), end: hhmm(Math.min(1439, s + 15 + Math.floor(rnd() * 300))), days: pick(["daily", "weekdays", "weekend", ["Mon", "Thu"]]), sitting: rnd() > 0.5 }; }),
    tasks: Array.from({ length: Math.floor(rnd() * 15) }, (_, i) => ({ title: "T" + i, minutes: 5 + Math.floor(rnd() * 200), priority: pick(["High", "Medium", "Low"]), category: pick(["Work", "Study", "Household", "Personal"]), owner: pick(["me", "shared", "delegate"]), frequency: pick(["Once", "Daily", "Alternate days", "Weekly"]), when: pick(["any", "morning", "afternoon", "evening"]), deadline: rnd() > 0.6 ? "2026-12-0" + (1 + Math.floor(rnd() * 9)) : null })),
    medicines: [], today: { energy: pick(["High", "Moderate", "Low", "Exhausted"]), condition: pick(["Healthy", "Tired", "Unwell", "Recovering"]), fromTime: rnd() > 0.7 ? hhmm(wake + Math.floor(rnd() * 600)) : undefined }
  };
  const r = handleGenerate(b);
  assert(!r.error, JSON.stringify(r.error) + JSON.stringify(b.profile));
}
console.log("all tests passed");
