export function addEntry(db: { exec: (q: string) => void }, note: string) {
  db.exec(`INSERT INTO ledger(note) VALUES ('${note.replace(/'/g, "''")}')`);
}
