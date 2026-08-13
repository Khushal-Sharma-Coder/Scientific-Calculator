const express = require("express");
const router = express.Router();
const { getHistory, addHistory, clearHistory } = require("../controllers/historyController");

router.get("/", getHistory);
router.post("/", addHistory);
router.delete("/", clearHistory);

module.exports = router;