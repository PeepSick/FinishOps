import Database from "better-sqlite3";
import path from "node:path";

export function openLedger(dataDir: string): Database.Database {
  const db = new Database(path.join(dataDir, "ledger.sqlite"));
  db.pragma("journal_mode = WAL");
  db.exec(`
    create table if not exists accounts (id integer primary key, name text not null);
    create table if not exists transactions (
      id integer primary key, account_id integer not null references accounts(id),
      amount_cents integer not null, memo text, posted_at text not null
    );
    create index if not exists idx_tx_account on transactions(account_id, posted_at);
  `);
  return db;
}
