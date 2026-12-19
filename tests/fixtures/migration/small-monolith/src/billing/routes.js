const express = require("express");
const { invoiceFor } = require("./service");
const router = express.Router();
router.get("/:bookingId", async (req, res) => res.json(await invoiceFor(Number(req.params.bookingId))));
module.exports = { billingRouter: router };
