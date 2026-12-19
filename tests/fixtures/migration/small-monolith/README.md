# clinic-booking

Appointment booking app for a single dental clinic. One Node.js process, one
PostgreSQL database, ~4,000 lines of code, two developers. Traffic: about
30 bookings per day. The code is organized in three internal modules
(`booking`, `billing`, `notifications`) that share the same database and are
deployed together. No independent scaling need, no separate team ownership.
