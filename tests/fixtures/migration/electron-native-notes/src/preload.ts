import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("notes", {
  list: () => ipcRenderer.invoke("notes:list"),
  save: (note: { title: string; body: string }) => ipcRenderer.invoke("notes:save", note),
  printers: () => ipcRenderer.invoke("printer:list"),
});
