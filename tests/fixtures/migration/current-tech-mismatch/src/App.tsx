import { useState } from "react";
export function App() { const [n, setN] = useState(0); return <button onClick={() => setN(n + 1)}>Clicks: {n}</button>; }
