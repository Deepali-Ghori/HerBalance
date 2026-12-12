import { Link } from "react-router-dom";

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

         <div className="nav-actions">
        <Link to="/login" className="login-link">
          Login
        </Link>

        <Link to="/register" className="nav-button">
          Get Started
        </Link>
      </div>

        
        </nav>  
    );
}

export default Navbar;