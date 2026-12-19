import type Database from "better-sqlite3";

export function monthlyTotals(db: Database.Database): { month: string; total: number }[] {
  return db.prepare("select strftime('%Y-%m', posted_at) as month, sum(amount_cents) as total from transactions group by month order by month").all() as { month: string; total: number }[];
}
