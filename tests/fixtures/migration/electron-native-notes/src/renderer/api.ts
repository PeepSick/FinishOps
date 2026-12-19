import type { IpcRenderer } from "electron";
const api = (window as unknown as { notes: { list: () => Promise<{ id: number; title: string; body: string }[]>; save: (n: { title: string; body: string }) => Promise<unknown> } }).notes;
export const listNotes = () => api.list();
export const saveNote = (n: { title: string; body: string }) => api.save(n);
