const express = require("express");
const { sendReminders } = require("./service");
const router = express.Router();
router.post("/reminders", async (_req, res) => res.json({ sent: await sendReminders() }));
module.exports = { notificationRouter: router };
