require("dotenv").config();

const express = require("express");
const cors = require("cors");

const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const plannerRoutes = require("./routes/plannerRoutes");


const app = express();

app.use(cors());
app.use(express.json());

// Authentication routes
app.use("/api/auth", authRoutes);
// Planner routes
app.use("/api/planner", plannerRoutes);

app.get("/", (req, res) => {
    res.send("Welcome to HerBalance Backend!");
});

// Connect MongoDB and start server
const startServer = async () => {
    await connectDB();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
};

startServer();