const History = require("../models/History");

exports.getHistory = async (req, res) => {
  try {
    const entries = await History.find().sort({ createdAt: -1 }).limit(50);
    res.status(200).json(entries);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch history", error: err.message });
  }
};

exports.addHistory = async (req, res) => {
  try {
    const { expression, result } = req.body;
    if (!expression || !result) {
      return res.status(400).json({ message: "expression and result are required" });
    }
    const entry = await History.create({ expression, result });
    res.status(201).json(entry);
  } catch (err) {
    res.status(500).json({ message: "Failed to save history entry", error: err.message });
  }
};

exports.clearHistory = async (req, res) => {
  try {
    await History.deleteMany({});
    res.status(200).json({ message: "History cleared" });
  } catch (err) {
    res.status(500).json({ message: "Failed to clear history", error: err.message });
  }
};