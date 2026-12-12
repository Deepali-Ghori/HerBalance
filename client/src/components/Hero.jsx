import heroImage from "../assets/hero-img.jpg";
function Hero() {
  return (
    <section className="hero">

      <div className="hero-content">
        <p className="hero-tag">
          A SPACE THAT UNDERSTANDS YOU
        </p>

        <h1>
          Your life. Your health.
          <span> Your balance.</span>
        </h1>

        <p className="hero-description">
          Manage your everyday responsibilities,
          take care of your well-being and make
          more room for yourself.
        </p>

        <div className="hero-buttons">
          <button>Get Started</button>
          <button>Explore Features</button>
        </div>
      </div>

      <div className="hero-image">
        <img src={heroImage} alt="A woman enjoying her balanced lifestyle" />
      </div>

    </section>
  );
}

export default Hero;
