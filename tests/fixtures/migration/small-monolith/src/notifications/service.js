const { pool } = require("../db");
async function sendReminders() {
  const { rows } = await pool.query("select id from bookings where starts_at::date = current_date + 1");
  return rows.length;
}
module.exports = { sendReminders };
