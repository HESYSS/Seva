"use client";
import { useCallback, useSyncExternalStore } from "react";
const eventName = "workspace-state";
function subscribe(changed: () => void) { window.addEventListener("storage", changed); window.addEventListener(eventName, changed); return () => { window.removeEventListener("storage", changed); window.removeEventListener(eventName, changed); }; }
export function useStoredString(key: string) {
  const read = useCallback(() => { try { return localStorage.getItem(key) ?? ""; } catch { return ""; } }, [key]);
  return useSyncExternalStore(subscribe, read, () => "");
}
export function writeStoredString(key: string, value: string) { try { localStorage.setItem(key, value); window.dispatchEvent(new Event(eventName)); } catch { /* Optional browser preference. */ } }
