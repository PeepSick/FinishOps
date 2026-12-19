const { pool } = require("../db");
async function invoiceFor(bookingId) {
  const result = await pool.query("select * from invoices where booking_id = $1", [bookingId]);
  return result.rows[0] ?? null;
}
module.exports = { invoiceFor };
