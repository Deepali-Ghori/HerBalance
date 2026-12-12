
import { CalendarDays, Heart, House, Users } from "lucide-react";
import { Link } from "react-router-dom";
import "./Feature.css";

function Features() {
  const features = [
    {
      icon: <CalendarDays size={28} />,
      title: "Smart Daily Planner",
      description:
        "Plan your work, studies and everyday responsibilities in one place.",
      link: "/planner"
    },
    {
      icon: <Heart size={28} />,
      title: "Wellness & Health",
      description:
        "Make space for your health, rest and personal well-being.",
      link: "#"
    },
    {
      icon: <House size={28} />,
      title: "Household Management",
      description:
        "Organize household tasks and make sharing responsibilities easier.",
      link: "#"
    },
    {
      icon: <Users size={28} />,
      title: "HerCircle Community",
      description:
        "Connect with women, exchange experiences and support one another.",
      link: "#"
    }
  ];

  return (
    <section className="features" id="features">
      <div className="features-heading">
        <p className="features-tag">WHAT HERBALANCE OFFERS</p>

        <h2>
          Everything you need, <span>in one place.</span>
        </h2>

        <p>
          Small steps towards a more balanced and supported everyday life.
        </p>
      </div>

      <div className="features-grid">
        {features.map((feature, index) => (
          <Link
            to={feature.link}
            className="feature-card"
            key={index}
          >
            <div className="feature-icon">
              {feature.icon}
            </div>

            <h3>{feature.title}</h3>

            <p>{feature.description}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default Features;
