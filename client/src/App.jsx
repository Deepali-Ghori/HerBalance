
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Hero from "./components/Hero";
import Navbar from "./components/Navbar";
import About from "./components/About";
import Features from "./components/Features";
import HerCircle from "./components/HerCircle";
import LifeSkills from "./components/LifeSkills";
import CallToAction from "./components/CallToAction";
import Footer from "./components/Footer";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Planner from "./pages/Planner";
import WellnessCheckIn from "./pages/WellnessCheckin";
import MyTasks from "./pages/MyTasks";

function Home() {
  return (
    <>
      <Navbar />
      <Hero />
      <About />
      <Features />
      <HerCircle />
      <LifeSkills />
      <CallToAction />
      <Footer />
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/planner" element={<Planner />} />
        <Route path="/wellness" element={<WellnessCheckIn />} />
        <Route path="/my-tasks" element={<MyTasks />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
