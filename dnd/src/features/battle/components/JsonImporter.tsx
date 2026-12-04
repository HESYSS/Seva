"use client";
import { useState } from "react";
import { monsterFromJson, normalizedName, type ImportItem } from "../domain/monsterImport";
import type { LibraryData, LibraryEntry } from "../domain/library";
import { libraryBase, responseData } from "../client/http";
type Preview = ImportItem & { data?: LibraryData; error?: string; duplicate?: boolean };
export function JsonImporter({ adventureId, entries, onImported, expanded = false }: { adventureId: string | null; entries: LibraryEntry[]; onImported: (entries: LibraryEntry[]) => void; expanded?: boolean }) {
  const [rows, setRows] = useState<Preview[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  async function preview(files: FileList | null) {
    setError(""); setNotice(""); setRows([]); if (!files) return;
    if (files.length > 20 || Array.from(files).reduce((sum, file) => sum + file.size, 0) > 10 * 1024 * 1024) { setError("Выберите до 20 файлов общим размером до 10 МБ."); return; }
    setBusy(true);
    const seen = new Set(entries.filter(entry => entry.kind === "monster").map(entry => normalizedName(entry.name)));
    const result: Preview[] = [];
    for (const file of Array.from(files)) {
      try {
        if (file.size > 2 * 1024 * 1024) throw new Error("Файл больше 2 МБ");
        const source = JSON.parse(await file.text()) as unknown, data = monsterFromJson(file.name, source);
        const target = entries.find(entry => entry.kind === "monster" && normalizedName(entry.name) === normalizedName(data.name));
        const duplicate = seen.has(normalizedName(data.name)); seen.add(normalizedName(data.name));
        result.push({ fileName: file.name, source, data, duplicate, targetId: target?.id, mode: duplicate ? "skip" : "copy" });
      } catch (reason) { result.push({ fileName: file.name, source: null, mode: "skip", error: reason instanceof Error ? reason.message : "Неверный JSON" }); }
    }
    setRows(result); setBusy(false);
  }
  async function confirm() {
    setBusy(true); setError("");
    try {
      const imported = await fetch(`${libraryBase(adventureId)}/imports`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: rows.filter(row => row.data && row.mode !== "skip").map(({ fileName, source, mode, targetId }) => ({ fileName, source, mode, targetId })) }) }).then(responseData<LibraryEntry[]>);
      onImported(imported); setRows([]); setNotice("Существа импортированы.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка импорта"); }
    finally { setBusy(false); }
  }
  return <details open={expanded || undefined} className="space-y-2 border-t border-neutral-700 pt-2"><summary className="cursor-pointer py-1">Импорт существ из JSON</summary>
    <label className="block">JSON файлы<input disabled={busy} className="mt-2 w-full text-xs" type="file" multiple accept=".json,application/json" onChange={event => void preview(event.target.files)} /></label>
    <p className="text-xs text-neutral-400">До 20 файлов, по 2 МБ. Форматы system и actorData из проекта. Портрет можно загрузить после импорта.</p>
    {rows.map((row, index) => <article key={`${index}:${row.fileName}`} className="space-y-1 rounded border border-neutral-600 p-2">
      <p className="break-all text-xs text-neutral-400">{row.fileName}</p>
      {row.error ? <p role="alert" className="text-red-300">{row.error}</p> : <>
        <p className="break-words font-semibold">{row.data?.name}</p>
        <p>HP {row.data?.hpFormula ?? row.data?.hp} · инициатива d20 {Number(row.data?.initiative) >= 0 ? "+" : ""}{row.data?.initiative}</p>
        <p>Защита {row.data?.armorClass ?? "—"} · сопротивления: {row.data?.resistances.join(", ") || "нет"}</p>
        {row.duplicate && <p className="text-amber-300">Найден дубликат</p>}
        <label className="block">Действие: {row.fileName}<select className="mt-1 w-full rounded bg-neutral-800 p-2" disabled={busy} value={row.mode} onChange={event => setRows(current => current.map((item, at) => at === index ? { ...item, mode: event.target.value as ImportItem["mode"] } : item))}>
          <option value="skip">Пропустить</option><option value="copy">{row.duplicate ? "Добавить копию" : "Добавить"}</option>{row.targetId && <option value="replace">Заменить в библиотеке</option>}
        </select></label>
      </>}
    </article>)}
    {!!rows.length && <button className="w-full rounded bg-blue-700 p-2 disabled:opacity-40" disabled={busy || !rows.some(row => row.data && row.mode !== "skip")} onClick={() => void confirm()}>Подтвердить импорт</button>}
    {busy && <p role="status">Обработка файлов…</p>}{notice && <p role="status" className="text-green-300">{notice}</p>}{error && <p role="alert" className="text-red-300">{error}</p>}
  </details>;
}
