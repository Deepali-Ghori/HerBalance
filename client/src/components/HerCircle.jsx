
import { Users, MessageCircle, HeartHandshake } from "lucide-react";

function HerCircle() {
  return (
    <section className="hercircle" id="community">
      <div className="hercircle-content">
        <p className="hercircle-tag">YOU ARE NOT ALONE</p>

        <h2>
          Meet your circle.
          <span> Share, learn and grow together.</span>
        </h2>

        <p className="hercircle-description">
          Life comes with different challenges, and sometimes the best
          support comes from women who understand. HerCircle is a
          welcoming community where you can share experiences, ask
          questions and learn from one another.
        </p>

        <div className="hercircle-points">
          <div>
            <MessageCircle />
            <span>Share your experiences</span>
          </div>

          <div>
            <HeartHandshake />
            <span>Give and receive support</span>
          </div>

          <div>
            <Users />
            <span>Learn and grow together</span>
          </div>
        </div>

        <button className="hercircle-button">
          Explore HerCircle
        </button>
      </div>
    </section>
  );
}

export default HerCircle;
