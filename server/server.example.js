// Example only: if you already have an Express app, just add the two lines marked (*).
const express = require("express");
const cors = require("cors");
const plannerRoutes = require("./routes/planner"); // (*)

const app = express();
app.use(cors({ origin: "http://localhost:5173" })); // change to your React dev URL
app.use(express.json({ limit: "100kb" }));
app.use("/api/planner", plannerRoutes);             // (*)
app.listen(5000, () => console.log("API on http://localhost:5000"));
