function Navbar() {
    return (
        <nav className= "navbar">
        <div className= "logo">
            HerBalance<span>.</span>
        </div>

        <div className= "nav-links">
            <a href="/">Home</a>
             <a href="#about">About</a>
              <a href="#features">Features</a>
               <a href="#community">HerCircle</a>
        </div>

        <button className= "nav-button">Get Started</button>
        </nav>  
    );
}

export default Navbar;