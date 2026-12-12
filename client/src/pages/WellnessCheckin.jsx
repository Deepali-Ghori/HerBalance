
import { useState } from "react";
import "./WellnessCheckIn.css";

const initialForm = {
  age: "",
  diet: "",
  lifeStage: "",
  healthConditions: "",
  sleepHours: "",
  sleepQuality: "",
  foodQuality: "",
  junkFood: "",
  fruitsVegetables: "",
  proteinFoods: "",
  ironFoods: "",
  calciumFoods: "",
  water: "",
  activity: "",
  stress: "",
  personalTime: ""
};

function WellnessCheckIn({ onComplete }) {
  const [form, setForm] = useState(initialForm);
  const [submitted, setSubmitted] = useState(false);
  const [insights, setInsights] = useState([]);

  const updateField = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const generateInsights = () => {
    const suggestions = [];

    if (Number(form.sleepHours) < 7) {
      suggestions.push({
        title: "Sleep and rest",
        message: "Your reported sleep was below 7 hours. Try protecting enough time for rest tonight."
      });
    }

    if (form.foodQuality === "mostly-junk" || form.foodQuality === "irregular") {
      suggestions.push({
        title: "Food habits",
        message: "Try including more balanced, regular meals made with a variety of food groups."
      });
    }

    if (form.junkFood === "often") {
      suggestions.push({
        title: "Packaged and junk food",
        message: "Try replacing some highly processed snacks with fruits, nuts or other nourishing options."
      });
    }

    if (form.fruitsVegetables === "none") {
      suggestions.push({
        title: "Fruits and vegetables",
        message: "Try adding a fruit or vegetable to your meals today."
      });
    }

    if (form.proteinFoods === "rarely") {
      suggestions.push({
        title: "Protein intake",
        message: "Consider adding dal, beans, paneer, curd, soy, eggs or other suitable protein sources."
      });
    }

    if (form.ironFoods === "rarely") {
      suggestions.push({
        title: "Iron-rich foods",
        message: "Consider including lentils, beans, leafy vegetables or other iron-rich foods."
      });
    }

    if (form.calciumFoods === "rarely") {
      suggestions.push({
        title: "Calcium-rich foods",
        message: "Consider including milk, curd, paneer, calcium-set tofu or suitable fortified alternatives."
      });
    }

    if (form.water === "less-1") {
      suggestions.push({
        title: "Hydration",
        message: "Your reported water intake was low. Keep water accessible and drink regularly."
      });
    }

    if (form.activity === "none") {
      suggestions.push({
        title: "Physical activity",
        message: "Try adding a comfortable walk or a short movement break today."
      });
    }

    if (form.stress === "high") {
      suggestions.push({
        title: "Stress and workload",
        message: "Try scheduling short breaks and reviewing which responsibilities can be postponed or shared."
      });
    }

    if (form.personalTime === "none") {
      suggestions.push({
        title: "Personal time",
        message: "Reserve a little time for an activity that helps you relax."
      });
    }

    if (suggestions.length === 0) {
      suggestions.push({
        title: "Keep building healthy habits",
        message: "Your responses did not flag these particular areas. Continue maintaining a balanced routine."
      });
    }

    return suggestions;
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const results = generateInsights();

    setInsights(results);
    setSubmitted(true);

    if (onComplete) {
      onComplete({
        profile: {
          age: Number(form.age),
          diet: form.diet,
          lifeStage: form.lifeStage,
          healthConditions: form.healthConditions
        },
        previousDay: {
          sleepHours: form.sleepHours,
          sleepQuality: form.sleepQuality,
          foodQuality: form.foodQuality,
          junkFood: form.junkFood,
          fruitsVegetables: form.fruitsVegetables,
          proteinFoods: form.proteinFoods,
          ironFoods: form.ironFoods,
          calciumFoods: form.calciumFoods,
          water: form.water,
          activity: form.activity,
          stress: form.stress,
          personalTime: form.personalTime
        },
        insights: results
      });
    }
  };

  return (
    <div className="wellness-page">
      <div className="wellness-container">

        <div className="wellness-heading">
          <span>HERBALANCE WELLNESS</span>
          <h1>Take care of yourself, too.</h1>
          <p>
            Tell us a little about your health and yesterday's routine.
            We'll suggest small improvements for today.
          </p>
        </div>

        {!submitted ? (
          <form onSubmit={handleSubmit}>

            <section className="wellness-card">
              <h2>01. About You</h2>
              <p className="section-description">
                These details help us make age- and diet-aware suggestions.
              </p>

              <div className="wellness-field">
                <label>Your age *</label>
                <input
                  type="number"
                  name="age"
                  min="18"
                  max="100"
                  value={form.age}
                  onChange={updateField}
                  placeholder="Enter your age"
                  required
                />
              </div>

              <div className="wellness-field">
                <label>Diet preference *</label>
                <select name="diet" value={form.diet} onChange={updateField} required>
                  <option value="">Select your diet</option>
                  <option value="vegetarian">Vegetarian</option>
                  <option value="vegan">Vegan</option>
                  <option value="eggetarian">Eggetarian</option>
                  <option value="non-vegetarian">Non-vegetarian</option>
                </select>
              </div>

              <div className="wellness-field">
                <label>Current life stage (optional)</label>
                <select name="lifeStage" value={form.lifeStage} onChange={updateField}>
                  <option value="">Prefer not to say / Not applicable</option>
                  <option value="regular-periods">Regular menstrual cycles</option>
                  <option value="irregular-periods">Irregular menstrual cycles</option>
                  <option value="pregnant">Pregnant</option>
                  <option value="breastfeeding">Breastfeeding</option>
                  <option value="perimenopause">Perimenopause</option>
                  <option value="menopause">Menopause</option>
                </select>
              </div>

              <div className="wellness-field">
                <label>
                  Any diagnosed health condition? (optional)
                </label>
                <input
                  type="text"
                  name="healthConditions"
                  value={form.healthConditions}
                  onChange={updateField}
                  placeholder="Only if you wish to share"
                />
              </div>
            </section>

            <section className="wellness-card">
              <h2>02. How Was Yesterday?</h2>
              <p className="section-description">
                Your answers help us understand your daily habits.
              </p>

              <div className="wellness-field">
                <label>How many hours did you sleep? *</label>
                <select name="sleepHours" value={form.sleepHours} onChange={updateField} required>
                  <option value="">Select hours</option>
                  <option value="4">Less than 5 hours</option>
                  <option value="5.5">5–6 hours</option>
                  <option value="6.5">6–7 hours</option>
                  <option value="8">7–9 hours</option>
                  <option value="10">More than 9 hours</option>
                </select>
              </div>

              <div className="wellness-field">
                <label>How was your sleep quality?</label>
                <select name="sleepQuality" value={form.sleepQuality} onChange={updateField}>
                  <option value="">Select</option>
                  <option value="good">Good</option>
                  <option value="average">Average</option>
                  <option value="poor">Poor / disturbed</option>
                </select>
              </div>

              <div className="wellness-field">
                <label>How was your food yesterday? *</label>
                <select name="foodQuality" value={form.foodQuality} onChange={updateField} required>
                  <option value="">Select</option>
                  <option value="balanced">Mostly balanced and home-cooked</option>
                  <option value="mixed">Mix of healthy and outside food</option>
                  <option value="mostly-junk">Mostly junk / packaged food</option>
                  <option value="irregular">Irregular meals / skipped meals</option>
                </select>
              </div>

              <div className="wellness-field">
                <label>How often did you eat junk or packaged food?</label>
                <select name="junkFood" value={form.junkFood} onChange={updateField}>
                  <option value="">Select</option>
                  <option value="none">Not at all</option>
                  <option value="once">Once</option>
                  <option value="sometimes">2–3 times</option>
                  <option value="often">More than 3 times</option>
                </select>
              </div>

              <div className="wellness-field">
                <label>Did you eat fruits and vegetables?</label>
                <select name="fruitsVegetables" value={form.fruitsVegetables} onChange={updateField}>
                  <option value="">Select</option>
                  <option value="both">Both fruits and vegetables</option>
                  <option value="some">Only fruits or only vegetables</option>
                  <option value="none">Neither</option>
                </select>
              </div>
            </section>

            <section className="wellness-card">
              <h2>03. Nutrition Check</h2>
              <p className="section-description">
                Tell us how often you included important food sources.
                These answers are not medical tests for deficiencies.
              </p>

              {[
                {
                  name: "proteinFoods",
                  label: "Protein-rich foods",
                  examples: "Dal, beans, paneer, curd, soy, eggs, fish or meat"
                },
                {
                  name: "ironFoods",
                  label: "Iron-rich foods",
                  examples: "Lentils, beans, leafy vegetables or meat"
                },
                {
                  name: "calciumFoods",
                  label: "Calcium-rich foods",
                  examples: "Milk, curd, paneer, tofu or fortified alternatives"
                }
              ].map((item) => (
                <div className="wellness-field" key={item.name}>
                  <label>{item.label}</label>
                  <small>{item.examples}</small>
                  <select
                    name={item.name}
                    value={form[item.name]}
                    onChange={updateField}
                  >
                    <option value="">Select</option>
                    <option value="regularly">Multiple times yesterday</option>
                    <option value="once">Once yesterday</option>
                    <option value="rarely">Not included yesterday</option>
                    <option value="unsure">Not sure</option>
                  </select>
                </div>
              ))}

              <div className="wellness-field">
                <label>How much water did you drink yesterday? *</label>
                <select name="water" value={form.water} onChange={updateField} required>
                  <option value="">Select amount</option>
                  <option value="less-1">Less than 1 litre</option>
                  <option value="1-2">1–2 litres</option>
                  <option value="2-3">2–3 litres</option>
                  <option value="more-3">More than 3 litres</option>
                  <option value="unknown">I don't remember</option>
                </select>
              </div>
            </section>

            <section className="wellness-card">
              <h2>04. Lifestyle and Well-being</h2>

              <div className="wellness-field">
                <label>How much physical activity did you do?</label>
                <select name="activity" value={form.activity} onChange={updateField}>
                  <option value="">Select</option>
                  <option value="none">None</option>
                  <option value="under-15">Less than 15 minutes</option>
                  <option value="15-30">15–30 minutes</option>
                  <option value="30-60">30–60 minutes</option>
                  <option value="above-60">More than 60 minutes</option>
                </select>
              </div>

              <div className="wellness-field">
                <label>How was your stress level?</label>
                <select name="stress" value={form.stress} onChange={updateField}>
                  <option value="">Select</option>
                  <option value="low">Low</option>
                  <option value="moderate">Moderate</option>
                  <option value="high">High</option>
                </select>
              </div>

              <div className="wellness-field">
                <label>How much personal time did you get?</label>
                <select name="personalTime" value={form.personalTime} onChange={updateField}>
                  <option value="">Select</option>
                  <option value="none">No personal time</option>
                  <option value="under-15">Less than 15 minutes</option>
                  <option value="15-30">15–30 minutes</option>
                  <option value="above-30">More than 30 minutes</option>
                </select>
              </div>
            </section>

            <button className="wellness-submit" type="submit">
              Analyze My Well-being
            </button>

          </form>
        ) : (
          <section className="wellness-card wellness-results">
            <h2>Your Well-being Insights</h2>
            <p className="section-description">
              These suggestions are based on your reported habits, not a medical diagnosis.
            </p>

            {insights.map((item, index) => (
              <div className="insight-item" key={index}>
                <h3>{item.title}</h3>
                <p>{item.message}</p>
              </div>
            ))}

            <button
              className="wellness-submit"
              type="button"
              onClick={() => setSubmitted(false)}
            >
              Edit My Answers
            </button>
          </section>
        )}

      </div>
    </div>
  );
}

export default WellnessCheckIn;
