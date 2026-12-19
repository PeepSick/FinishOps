import Database from "better-sqlite3";

export function openDb(file: string) {
  return new Database(file);
}
