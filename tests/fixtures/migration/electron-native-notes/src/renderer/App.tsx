import { useEffect, useState } from "react";
import { listNotes, saveNote } from "./api";

export function App() {
  const [notes, setNotes] = useState<{ id: number; title: string; body: string }[]>([]);
  useEffect(() => { listNotes().then(setNotes); }, []);
  return (
    <main>
      <h1>Notes</h1>
      <button onClick={() => saveNote({ title: "New", body: "" }).then(listNotes).then(setNotes)}>Add</button>
      <ul>{notes.map((n) => <li key={n.id}>{n.title}</li>)}</ul>
    </main>
  );
}
