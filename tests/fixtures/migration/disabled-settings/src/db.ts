import Database from "better-sqlite3";
export const db = new Database("ledger.db");
export function listEntries() { return db.prepare("select * from entries").all(); }
