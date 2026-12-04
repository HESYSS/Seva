"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
type Guard = { save: () => Promise<void>; isDirty: () => boolean };
type Tracker = { index: number };
type TrackedWindow = Window & { __dndHistory?: Tracker };
const marker = "__dndIndex";
function historyTracker(): Tracker {
  const win = window as TrackedWindow;
  if (win.__dndHistory) return win.__dndHistory;
  const record = (value: unknown): Record<string, unknown> => value && typeof value === "object" ? value as Record<string, unknown> : {};
  const tracker = { index: typeof history.state?.[marker] === "number" ? history.state[marker] : 0 };
  const push = history.pushState.bind(history), replace = history.replaceState.bind(history);
  replace({ ...record(history.state), [marker]: tracker.index }, "", location.href);
  history.pushState = (data, unused, url) => { const next = tracker.index + 1; push({ ...record(data), [marker]: next }, unused, url); tracker.index = next; };
  history.replaceState = (data, unused, url) => { const values = record(data); const next = typeof values[marker] === "number" ? values[marker] : tracker.index; replace({ ...values, [marker]: next }, unused, url); tracker.index = next; };
  win.__dndHistory = tracker; return tracker;
}
const Context = createContext<{ navigate: (href: string) => Promise<void>; register: (guard: Guard | null) => void; clearError: () => void; pending: boolean; error: string } | null>(null);
export function useNavigation() { const value = useContext(Context); if (!value) throw new Error("NavigationProvider отсутствует"); return value; }
export function useBattleNavigation(save: () => Promise<void>, dirty: boolean) {
  const navigation = useNavigation(), dirtyRef = useRef(dirty);
  const { register } = navigation;
  useEffect(() => { dirtyRef.current = dirty; }, [dirty]);
  useEffect(() => { register({ save, isDirty: () => dirtyRef.current }); return () => register(null); }, [save, register]);
  return navigation;
}
export function NavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter(), pathname = usePathname(), guard = useRef<Guard | null>(null), busy = useRef(false);
  const committedPath = useRef(pathname);
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  const register = useCallback((value: Guard | null) => { guard.current = value; }, []);
  const clearError = useCallback(() => setError(""), []);
  useEffect(() => { committedPath.current = pathname; queueMicrotask(() => { busy.current = false; setPending(false); }); }, [pathname]);
  const navigate = useCallback(async (href: string) => {
    const target = new URL(href, location.href);
    if (busy.current || target.href === location.href || target.origin !== location.origin) return;
    busy.current = true; setPending(true); setError("");
    try { await guard.current?.save(); router.push(target.pathname + target.search + target.hash); }
    catch (reason) { busy.current = false; setPending(false); setError(reason instanceof Error ? reason.message : "Не удалось сохранить бой"); }
  }, [router]);
  useEffect(() => {
    const tracker = historyTracker();
    const control: { working: boolean; current: number; restore?: () => void; allow?: number } = { working: false, current: tracker.index };
    function pop(event: PopStateEvent) {
      const target = typeof event.state?.[marker] === "number" ? event.state[marker] as number : tracker.index - 1;
      if (control.allow === target) { control.allow = undefined; control.working = false; tracker.index = target; return; }
      if (control.working) {
        event.stopImmediatePropagation();
        if (target === control.current) { control.restore?.(); control.restore = undefined; }
        else history.go(control.current - target);
        return;
      }
      if (!guard.current?.isDirty()) { tracker.index = target; return; }
      event.stopImmediatePropagation();
      const current = tracker.index, destination = location.pathname;
      control.working = true; control.current = current; busy.current = true; setPending(true); setError("");
      const restored = new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Не удалось восстановить адрес сцены. Бой остаётся открыт.")), 5000);
        control.restore = () => { clearTimeout(timer); resolve(); };
      });
      history.go(current - target);
      void restored.then(() => guard.current?.save()).then(() => {
        control.allow = target;
        history.go(target - current);
        if (destination === committedPath.current) { busy.current = false; setPending(false); }
      }).catch(reason => {
        control.working = false; busy.current = false; setPending(false); setError(reason instanceof Error ? reason.message : "Не удалось сохранить бой");
      });
    }
    function link(event: MouseEvent) {
      if (!guard.current || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target && anchor.target !== "_self" || anchor.hasAttribute("download")) return;
      const target = new URL(anchor.href);
      if (target.origin !== location.origin || target.pathname === location.pathname && target.search === location.search) return;
      event.preventDefault(); event.stopImmediatePropagation(); void navigate(target.pathname + target.search + target.hash);
    }
    window.addEventListener("popstate", pop, true); document.addEventListener("click", link, true);
    return () => { window.removeEventListener("popstate", pop, true); document.removeEventListener("click", link, true); };
  }, [navigate]);
  return <Context.Provider value={{ navigate, register, clearError, pending, error }}>{children}{pending && <div className="navigation-pending" role="status">Сохраняем бой перед переходом…</div>}</Context.Provider>;
}
