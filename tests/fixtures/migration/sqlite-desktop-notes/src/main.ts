import { app } from "electron";
import { openLedger } from "./db";
app.whenReady().then(() => { const db = openLedger(app.getPath("userData")); db.close(); });
