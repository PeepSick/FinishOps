import { app, BrowserWindow, ipcMain } from "electron";
import path from "node:path";
import Database from "better-sqlite3";
import { SerialPort } from "serialport";

const db = new Database(path.join(app.getPath("userData"), "notes.db"));

ipcMain.handle("notes:list", () => db.prepare("select id, title, body from notes order by id").all());
ipcMain.handle("notes:save", (_e, note: { title: string; body: string }) =>
  db.prepare("insert into notes(title, body) values (?, ?)").run(note.title, note.body));

ipcMain.handle("printer:list", async () => SerialPort.list());

app.whenReady().then(() => {
  const win = new BrowserWindow({ width: 1100, height: 720, webPreferences: { preload: path.join(__dirname, "preload.js") } });
  win.loadFile(path.join(__dirname, "renderer/index.html"));
});
