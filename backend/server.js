require("dotenv").config();

const express = require("express");
const cors = require("cors");

const supabase = require("./config/supabase");
const jobsRouter = require("./routes/jobs");

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/jobs", jobsRouter);

app.get("/", (req, res) => {
  res.json({
    message: "AI Job Tracker API is running"
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});