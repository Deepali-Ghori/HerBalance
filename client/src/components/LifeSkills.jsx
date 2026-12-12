
import {
  Wallet,
  CookingPot,
  ShieldCheck,
  Lightbulb
} from "lucide-react";

function LifeSkills() {
  const skills = [
    {
      icon: <Wallet size={26} />,
      title: "Money Management",
      description:
        "Learn budgeting, saving and managing your personal finances."
    },
    {
      icon: <CookingPot size={26} />,
      title: "Everyday Essentials",
      description:
        "Build confidence in handling daily tasks and independent living."
    },
    {
      icon: <ShieldCheck size={26} />,
      title: "Personal Safety",
      description:
        "Explore practical safety awareness and useful emergency skills."
    },
    {
      icon: <Lightbulb size={26} />,
      title: "Self Development",
      description:
        "Develop decision-making, confidence and problem-solving skills."
    }
  ];

  return (
    <section className="life-skills" id="life-skills">
      <div className="life-skills-heading">
        <p className="life-skills-tag">GROW AT YOUR OWN PACE</p>

        <h2>
          Skills for a more
          <span> independent you.</span>
        </h2>

        <p>
          Practical knowledge and everyday skills to help you
          feel confident, capable and independent.
        </p>
      </div>

      <div className="life-skills-grid">
        {skills.map((skill, index) => (
          <div className="life-skill-card" key={index}>
            <div className="life-skill-icon">{skill.icon}</div>
            <h3>{skill.title}</h3>
            <p>{skill.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default LifeSkills;
