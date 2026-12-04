"use client";
import { useEffect, useState } from "react";
import { libraryDataSchema, type LibraryData, type LibraryEntry } from "../domain/library";
import { responseData } from "./MapManager";
import { PortraitEditor } from "./PortraitEditor";
import { JsonImporter } from "./JsonImporter";

const blank: LibraryData = { kind: "hero", name: "", hp: 10, initiative: 10, armorClass: null, resistances: [], color: "#3b82f6" };
export function CreatureLibrary({ adventureId, onAdd, onGroup }: { adventureId: string; onAdd: (entry: LibraryEntry) => void; onGroup: (entries: LibraryEntry[]) => void }) {
  const [entries, setEntries] = useState<LibraryEntry[]>([]), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);
  const [error, setError] = useState(""), [editing, setEditing] = useState<string | null>(null), [form, setForm] = useState<LibraryData>(blank);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const input = "mt-1 w-full rounded bg-neutral-800 p-2";
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/adventures/${adventureId}/library`).then(responseData<LibraryEntry[]>).then(items => { if (!cancelled) setEntries(items); })
      .catch(() => { if (!cancelled) setError("Библиотека недоступна."); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [adventureId]);
  async function save(event: React.FormEvent) {
    event.preventDefault(); const parsed = libraryDataSchema.safeParse(form);
    if (!parsed.success) { setError(parsed.error.issues.map(issue => issue.message).join("; ")); return; }
    setBusy(true); setError("");
    try {
      const saved = await fetch(`/api/adventures/${adventureId}/library`, { method: editing ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...parsed.data, id: editing }) }).then(responseData<LibraryEntry>);
      setEntries(items => editing ? items.map(item => item.id === saved.id ? saved : item) : [...items, saved]);
      setOpen(false); setEditing(null); setForm(blank);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка сохранения героя"); }
    finally { setBusy(false); }
  }
  return <section aria-label="Герои приключения" className="space-y-2 border-t border-neutral-700 pt-3 text-sm">
    <h3 className="font-semibold">Герои приключения</h3>
    {loading ? <p className="text-neutral-400">Загрузка героев…</p> : !entries.length ? <p className="text-neutral-400">Добавьте героев вашей группы.</p> : null}
    {entries.filter(item => item.kind === "hero").map(entry => <article key={entry.id} className="rounded border border-neutral-600 p-2">
      <button className="flex w-full items-center gap-2 text-left" onClick={() => onAdd(entry)}><span aria-hidden="true" className="h-9 w-9 shrink-0 rounded-full bg-cover bg-center" style={{ backgroundColor: entry.color, backgroundImage: entry.image ? `url(${entry.image})` : undefined }} /><span className="break-words">+ {entry.name}</span></button>
      <button className="mt-1 text-xs text-neutral-300 underline" onClick={() => { setEditing(entry.id); setForm(entry); setOpen(true); }}>Изменить: {entry.name}</button>
    </article>)}
    <button disabled={!entries.some(item => item.kind === "hero")} className="w-full rounded bg-neutral-700 p-2 disabled:opacity-40" onClick={() => onGroup(entries)}>Добавить группу</button>
    <button className="w-full rounded border border-neutral-600 p-2" onClick={() => { setEditing(null); setForm(blank); setOpen(true); }}>Создать героя</button>
    <details className="border-t border-neutral-700 pt-2"><summary className="cursor-pointer py-1 font-semibold">Существа приключения ({entries.filter(item => item.kind === "monster").length})</summary>
      <label className="block">Поиск существ<input className={input} value={query} onChange={event => setQuery(event.target.value)} /></label>
      {entries.filter(item => item.kind === "monster" && item.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(entry => <article key={entry.id} className="mt-2 rounded border border-neutral-600 p-2">
        <button className="flex w-full items-center gap-2 text-left" onClick={() => onAdd(entry)}><span aria-hidden="true" className="h-9 w-9 shrink-0 rounded-full bg-cover bg-center" style={{ backgroundColor: entry.color, backgroundImage: `url(${entry.image ?? "/monster-fallback.svg"})` }} /><span className="break-words">+ {entry.name}</span></button>
        <button className="mt-1 text-xs text-neutral-300 underline" onClick={() => { setEditing(entry.id); setForm(entry); setOpen(true); }}>Изменить: {entry.name}</button>
      </article>)}
      <JsonImporter adventureId={adventureId} entries={entries} onImported={setEntries} />
    </details>
    {open && <form className="space-y-2 rounded border border-neutral-600 p-2" aria-label="Редактор героя" onSubmit={save}>
      <label className="block">{form.kind === "hero" ? "Имя героя" : "Имя существа"}<input className={input} value={form.name} maxLength={150} onChange={event => setForm({ ...form, name: event.target.value })} required /></label>
      <label className="block">Исходный HP<input className={input} type="number" min="0" max="1000000" value={form.hp} onChange={event => setForm({ ...form, hp: Number(event.target.value) })} required /></label>
      <label className="block">{form.kind === "hero" ? "Инициатива героя" : "Модификатор инициативы"}<input className={input} type="number" value={form.initiative} onChange={event => setForm({ ...form, initiative: Number(event.target.value) })} required /></label>
      {form.kind === "monster" && <><p className="text-xs text-neutral-400">Для существа инициатива — модификатор броска d20.</p><label className="block">Формула HP<input className={input} value={form.hpFormula ?? ""} onChange={event => setForm({ ...form, hpFormula: event.target.value || undefined })} /></label></>}
      <label className="block">Класс защиты<input className={input} type="number" min="0" value={form.armorClass ?? ""} onChange={event => setForm({ ...form, armorClass: event.target.value === "" ? null : Number(event.target.value) })} /></label>
      <label className="block">Сопротивления через запятую<input className={input} value={form.resistances.join(",")} onChange={event => setForm({ ...form, resistances: event.target.value.split(",") })} onBlur={() => setForm({ ...form, resistances: form.resistances.map(item => item.trim()).filter(Boolean) })} /></label>
      <label className="flex items-center justify-between">Цвет кольца<input type="color" value={form.color} onChange={event => setForm({ ...form, color: event.target.value })} /></label>
      <PortraitEditor key={editing ?? "new"} adventureId={adventureId} image={form.image} color={form.color} onChange={image => setForm(current => ({ ...current, image }))} />
      <div className="flex gap-2"><button disabled={busy} className="rounded bg-blue-700 p-2">{form.kind === "hero" ? "Сохранить героя" : "Сохранить существо"}</button><button type="button" className="rounded border border-neutral-600 p-2" onClick={() => setOpen(false)}>Отмена</button></div>
    </form>}
    {error && <p role="alert" className="text-red-300">{error}</p>}
  </section>;
}
