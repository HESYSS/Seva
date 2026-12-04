"use client";
import { useState } from "react";
import type { Adventure } from "../domain/adventure";
import { responseData } from "../client/http";
type Summary = { name: string; maps: number; heroes: number; monsters: number; portraits: number; scenes: number };
export function AdventureBackup({ busy, onExport, onRestored, expanded = false }: { busy: boolean; onExport?: () => Promise<void>; onRestored: (adventure: Adventure) => void; expanded?: boolean }) {
  const [file, setFile] = useState<File | null>(null), [summary, setSummary] = useState<Summary | null>(null);
  const [working, setWorking] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  async function send(confirm: boolean) {
    if (!file) return; setWorking(true); setError(""); setNotice("");
    try {
      const form = new FormData(); form.set("archive", file); if (confirm) form.set("confirm", "1");
      const response = await fetch("/api/adventures/import", { method: "POST", body: form });
      if (confirm) {
        const adventure = await responseData<Adventure>(response); onRestored(adventure); setSummary(null); setFile(null); setNotice(`Создано приключение «${adventure.name}». Выберите его в списке.`);
      } else setSummary(await responseData<Summary>(response));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка восстановления"); }
    finally { setWorking(false); }
  }
  return <details open={expanded || undefined} className="border-t border-neutral-700 pt-2 text-sm"><summary className="cursor-pointer py-1">Резервная копия</summary>
    <fieldset disabled={busy || working} className="mt-2 space-y-2">
      {onExport && <button className="w-full rounded bg-neutral-700 p-2 disabled:opacity-40" onClick={() => void onExport()}>Скачать приключение</button>}
      <p className="text-xs text-neutral-400">Архив содержит карты, портреты, библиотеки и сцены. Восстановление создаёт новое приключение.</p>
      <label className="block">Архив приключения<input className="mt-1 w-full text-xs" type="file" accept=".gz,application/gzip" onChange={event => {
        const chosen = event.target.files?.[0] ?? null; setSummary(null); setError(""); setNotice("");
        if (chosen && chosen.size > 50 * 1024 * 1024) { setFile(null); setError("Архив больше 50 МБ"); } else setFile(chosen);
      }} /></label>
      <button disabled={!file || working || busy} className="w-full rounded border border-neutral-600 p-2 disabled:opacity-40" onClick={() => void send(false)}>Проверить архив</button>
      {summary && <div className="space-y-2 rounded border border-neutral-600 p-2"><p className="break-words font-semibold">{summary.name}</p><p>Карт: {summary.maps} · сцен: {summary.scenes}</p><p>Героев: {summary.heroes} · существ: {summary.monsters} · портретов: {summary.portraits}</p>
        <p className="text-xs text-neutral-300">Будет создано новое приключение с пометкой «копия».</p>
        <button className="w-full rounded bg-blue-700 p-2" onClick={() => void send(true)}>Восстановить как новое приключение</button>
      </div>}
    </fieldset>
    {working && <p role="status" className="mt-2">Проверка и обработка архива…</p>}{error && <p role="alert" className="mt-2 text-red-300">{error}</p>}{notice && <p role="status" className="mt-2 text-green-300">{notice}</p>}
  </details>;
}
