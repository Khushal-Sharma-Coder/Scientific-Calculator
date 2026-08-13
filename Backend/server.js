require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const historyRoutes = require("./routes/historyRoutes");

const app = express();
app.use(cors());
app.use(express.json());
app.use("/api/history", historyRoutes);

app.get("/", (req, res) => {
  res.send("Calculator backend is running");
});

const PORT = process.env.PORT || 5000;
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("Connected to MongoDB Atlas - database: calculator");
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => console.error("MongoDB connection failed:", err.message));