const express = require("express");
const { createBooking, listBookings } = require("./service");
const router = express.Router();
router.get("/", async (_req, res) => res.json(await listBookings()));
router.post("/", async (req, res) => res.status(201).json(await createBooking(req.body)));
module.exports = { bookingRouter: router };
