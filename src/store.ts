import { useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import Database from "@tauri-apps/plugin-sql";
export const native = isTauri();
export const api = <T>(op: string, data: unknown = {}) =>
  invoke<T>("api", { op, data });
let db: Database | undefined;
const items = new Map<string, string>();
let writes = Promise.resolve<unknown>(null);
export async function init() {
  if (!native) return;
  const opened = await Database.load("sqlite:evrima.db");
  await opened.execute(
    "CREATE TABLE IF NOT EXISTS prefs(k TEXT PRIMARY KEY,v TEXT NOT NULL)",
  );
  for (const { k, v } of await opened.select<{ k: string; v: string }[]>(
    "SELECT * FROM prefs",
  ))
    items.set(k, v);
  db = opened;
}
export function save(k: string, value: unknown) {
  const v = JSON.stringify(value);
  items.set(k, v);
  if (db)
    writes = writes
      .then(() =>
        db!.execute("INSERT OR REPLACE INTO prefs(k,v) VALUES($1,$2)", [k, v]),
      )
      .catch(() => alert("Lỗi SQLite"));
  else
    try {
      localStorage.setItem(k, v);
    } catch {
      alert("Không đủ chỗ lưu dữ liệu");
    }
}
export function read<T>(k: string, def: T): T {
  try {
    return JSON.parse(items.get(k) ?? localStorage.getItem(k) ?? "null") ?? def;
  } catch {
    return def;
  }
}
export function useSaved<T>(k: string, def: T) {
  const [v, set] = useState<T>(() => read(k, def));
  useEffect(() => {
    save(k, v);
  }, [v, k]);
  return [v, set] as const;
}
export function download(filename: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text]));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
