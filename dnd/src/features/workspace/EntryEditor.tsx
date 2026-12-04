"use client";
import { useState, type FormEvent } from "react";
import { libraryDataSchema, type LibraryData } from "../battle/domain/library";
import { PortraitEditor } from "../battle/components/PortraitEditor";
import { Dialog } from "./Dialog";
export const blankEntry = (kind: LibraryData["kind"]): LibraryData => ({ kind, name: "", hp: 10, initiative: kind === "hero" ? 10 : 0, armorClass: null, resistances: [], color: kind === "hero" ? "#60a5fa" : "#ef4444" });
export function EntryEditor({ initial, adventureId, onSave, onClose }: { initial: LibraryData; adventureId: string | null; onSave: (data: LibraryData) => Promise<void>; onClose: () => void }) {
  const [form, setForm] = useState(initial), [resistances, setResistances] = useState(initial.resistances.join(", "));
  const [busy, setBusy] = useState(false), [portraitBusy, setPortraitBusy] = useState(false), [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busy || portraitBusy) return; const parsed = libraryDataSchema.safeParse({ ...form, resistances: resistances.split(",").map(item => item.trim()).filter(Boolean) });
    if (!parsed.success) { setError(parsed.error.issues.map(issue => `${issue.path.join(".")}: ${issue.message}`).join("; ")); return; }
    setBusy(true); setError("");
    try { await onSave(parsed.data); onClose(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка сохранения"); } finally { setBusy(false); }
  }
  return <Dialog wide title={initial.kind === "hero" ? "Редактор героя" : "Редактор существа"} onClose={() => { if (!busy && !portraitBusy) onClose(); }}>
    <form className="entry-editor" onSubmit={submit}><fieldset disabled={busy} className="editor-fields">
      <label>Имя<input value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} maxLength={150} required autoFocus /></label>
      <div className="form-columns"><label>Исходный HP<input type="number" min="0" max="1000000" value={form.hp} onChange={event => setForm({ ...form, hp: Number(event.target.value) })} required /></label>
        <label>{form.kind === "hero" ? "Инициатива" : "Модификатор инициативы"}<input type="number" min="-1000" max="1000" value={form.initiative} onChange={event => setForm({ ...form, initiative: Number(event.target.value) })} required /></label></div>
      {form.kind === "monster" && <label>Формула HP<input placeholder="Например, 2d6 + 2" value={form.hpFormula ?? ""} onChange={event => setForm({ ...form, hpFormula: event.target.value || undefined })} /><small>HP и d20 + модификатор инициативы бросаются при добавлении на карту.</small></label>}
      <label>Класс защиты<input type="number" min="0" max="1000" value={form.armorClass ?? ""} onChange={event => setForm({ ...form, armorClass: event.target.value === "" ? null : Number(event.target.value) })} /></label>
      <label>Сопротивления<input placeholder="Огонь, холод" value={resistances} onChange={event => setResistances(event.target.value)} /></label>
      <label className="color-field">Цвет кольца<input type="color" value={form.color} onChange={event => setForm({ ...form, color: event.target.value })} /></label>
    </fieldset><div className="editor-portrait"><PortraitEditor adventureId={adventureId} image={form.image} color={form.color} onBusyChange={setPortraitBusy} onChange={image => setForm(current => ({ ...current, image }))} /></div>
    <div className="dialog-actions">{error && <p role="alert" className="error-message">{error}</p>}<button type="button" className="secondary-button" disabled={busy || portraitBusy} onClick={onClose}>Отмена</button><button className="primary-button" disabled={busy || portraitBusy}>{busy ? "Сохранение…" : "Сохранить запись"}</button></div></form>
  </Dialog>;
}
