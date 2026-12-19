import type Database from "better-sqlite3";

export function addTransaction(db: Database.Database, accountId: number, amountCents: number, memo: string): number {
  const info = db.prepare("insert into transactions(account_id, amount_cents, memo, posted_at) values (?, ?, ?, datetime('now'))").run(accountId, amountCents, memo);
  return Number(info.lastInsertRowid);
}

export function balance(db: Database.Database, accountId: number): number {
  const row = db.prepare("select coalesce(sum(amount_cents), 0) as total from transactions where account_id = ?").get(accountId) as { total: number };
  return row.total;
}
