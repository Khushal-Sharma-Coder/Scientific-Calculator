const History = require("../models/History");

// GET /api/history
exports.getHistory = async (req, res) => {
  try {
    const clientId = req.headers["x-client-id"];
    if (!clientId) {
      return res.status(400).json({ message: "Missing client id" });
    }
    const entries = await History.find({ clientId }).sort({ createdAt: -1 }).limit(50);
    res.status(200).json(entries);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch history", error: err.message });
  }
};

// POST /api/history
exports.addHistory = async (req, res) => {
  try {
    const clientId = req.headers["x-client-id"];
    const { expression, result } = req.body;
    if (!clientId) {
      return res.status(400).json({ message: "Missing client id" });
    }
    if (!expression || !result) {
      return res.status(400).json({ message: "expression and result are required" });
    }
    const entry = await History.create({ clientId, expression, result });
    res.status(201).json(entry);
  } catch (err) {
    res.status(500).json({ message: "Failed to save history entry", error: err.message });
  }
};

// DELETE /api/history
exports.clearHistory = async (req, res) => {
  try {
    const clientId = req.headers["x-client-id"];
    if (!clientId) {
      return res.status(400).json({ message: "Missing client id" });
    }
    await History.deleteMany({ clientId });
    res.status(200).json({ message: "History cleared" });
  } catch (err) {
    res.status(500).json({ message: "Failed to clear history", error: err.message });
  }
};