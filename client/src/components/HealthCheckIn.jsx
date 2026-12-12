
import { useState } from "react";
import "./HealthCheckIn.css";

function HealthCheckIn({ onSubmit }) {
  const [healthData, setHealthData] = useState({
    age: "",
    lifeStage: "",
    sleepHours: "",
    foodQuality: "",
    waterIntake: "",
    protein: "",
    iron: "",
    calcium: "",
    fruitsVegetables: "",
    physicalActivity: "",
    stress: "",
    personalTime: ""
  });

  const updateField = (field, value) => {
    setHealthData((prev) => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(healthData);
  };

  return (
    <form className="health-form" onSubmit={handleSubmit}>
      <div className="health-grid">

        <div className="health-field">
          <label>Age</label>
          <input
            type="number"
            min="13"
            max="100"
            placeholder="Your age"
            value={healthData.age}
            onChange={(e) => updateField("age", e.target.value)}
          />
        </div>

        <div className="health-field">
          <label>Life stage</label>
          <select
            value={healthData.lifeStage}
            onChange={(e) => updateField("lifeStage", e.target.value)}
          >
            <option value="">Select</option>
            <option value="Regular menstrual cycles">Regular menstrual cycles</option>
            <option value="Irregular menstrual cycles">Irregular menstrual cycles</option>
            <option value="Pregnancy">Pregnancy</option>
            <option value="Breastfeeding">Breastfeeding</option>
            <option value="Perimenopause">Perimenopause</option>
            <option value="Menopause">Menopause</option>
            <option value="Prefer not to say">Prefer not to say</option>
          </select>
        </div>

        <div className="health-field">
          <label>Sleep last night</label>
          <select
            value={healthData.sleepHours}
            onChange={(e) => updateField("sleepHours", e.target.value)}
          >
            <option value="">Select hours</option>
            <option value="less5">Less than 5 hours</option>
            <option value="5">5–6 hours</option>
            <option value="6">6–7 hours</option>
            <option value="7">7–8 hours</option>
            <option value="9">More than 8 hours</option>
          </select>
        </div>

        <div className="health-field">
          <label>Food yesterday</label>
          <select
            value={healthData.foodQuality}
            onChange={(e) => updateField("foodQuality", e.target.value)}
          >
            <option value="">Select</option>
            <option value="homeCooked">Mostly home-cooked</option>
            <option value="mixed">Mix of home-cooked and outside</option>
            <option value="mostlyOutside">Mostly outside food</option>
            <option value="junk">Mostly junk food</option>
            <option value="skipped">Skipped meals</option>
          </select>
        </div>

        <div className="health-field">
          <label>Water intake</label>
          <select
            value={healthData.waterIntake}
            onChange={(e) => updateField("waterIntake", e.target.value)}
          >
            <option value="">Select</option>
            <option value="less1">Less than 1 litre</option>
            <option value="1to2">1–2 litres</option>
            <option value="2to3">2–3 litres</option>
            <option value="more3">More than 3 litres</option>
            <option value="unknown">Not sure</option>
          </select>
        </div>

        <div className="health-field">
          <label>Protein-rich foods</label>
          <select
            value={healthData.protein}
            onChange={(e) => updateField("protein", e.target.value)}
          >
            <option value="">Select</option>
            <option value="regularly">Had regularly</option>
            <option value="sometimes">Had sometimes</option>
            <option value="rarely">Hardly had any</option>
          </select>
        </div>

        <div className="health-field">
          <label>Iron-rich foods</label>
          <select
            value={healthData.iron}
            onChange={(e) => updateField("iron", e.target.value)}
          >
            <option value="">Select</option>
            <option value="regularly">Had regularly</option>
            <option value="sometimes">Had sometimes</option>
            <option value="rarely">Hardly had any</option>
          </select>
        </div>

        <div className="health-field">
          <label>Calcium-rich foods</label>
          <select
            value={healthData.calcium}
            onChange={(e) => updateField("calcium", e.target.value)}
          >
            <option value="">Select</option>
            <option value="regularly">Had regularly</option>
            <option value="sometimes">Had sometimes</option>
            <option value="rarely">Hardly had any</option>
          </select>
        </div>

        <div className="health-field">
          <label>Fruits and vegetables</label>
          <select
            value={healthData.fruitsVegetables}
            onChange={(e) => updateField("fruitsVegetables", e.target.value)}
          >
            <option value="">Select</option>
            <option value="regularly">Had regularly</option>
            <option value="sometimes">Had sometimes</option>
            <option value="rarely">Hardly had any</option>
          </select>
        </div>

        <div className="health-field">
          <label>Physical activity</label>
          <select
            value={healthData.physicalActivity}
            onChange={(e) => updateField("physicalActivity", e.target.value)}
          >
            <option value="">Select</option>
            <option value="active">Walk / exercise</option>
            <option value="light">Light activity</option>
            <option value="sitting">Mostly sitting</option>
            <option value="none">No activity</option>
          </select>
        </div>

        <div className="health-field">
          <label>Stress level</label>
          <select
            value={healthData.stress}
            onChange={(e) => updateField("stress", e.target.value)}
          >
            <option value="">Select</option>
            <option value="low">Low</option>
            <option value="medium">Moderate</option>
            <option value="high">High</option>
          </select>
        </div>

        <div className="health-field">
          <label>Personal time yesterday</label>
          <select
            value={healthData.personalTime}
            onChange={(e) => updateField("personalTime", e.target.value)}
          >
            <option value="">Select</option>
            <option value="enough">Enough</option>
            <option value="little">Very little</option>
            <option value="none">None</option>
          </select>
        </div>

      </div>

      <button type="submit" className="health-submit">
        Save Health Details
      </button>
    </form>
  );
}

export default HealthCheckIn;
