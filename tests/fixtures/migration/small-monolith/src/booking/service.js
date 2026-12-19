const { pool } = require("../db");
async function listBookings() { return (await pool.query("select * from bookings order by starts_at")).rows; }
async function createBooking({ patient, startsAt }) {
  const result = await pool.query("insert into bookings(patient, starts_at) values ($1, $2) returning *", [patient, startsAt]);
  return result.rows[0];
}
module.exports = { listBookings, createBooking };
