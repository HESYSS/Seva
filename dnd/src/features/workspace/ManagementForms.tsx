"use client";
import { useState } from "react";
import type { Adventure } from "../battle/domain/adventure";
import type { BattleMapRecord } from "../battle/domain/scene";
import { responseData } from "../battle/client/http";
export function MapSettingsForm({ map, adventureId, onSaved, beforeSave }: { map: BattleMapRecord; adventureId: string; onSaved: (map: BattleMapRecord) => void; beforeSave?: () => Promise<void> }) {
  const [name, setName] = useState(map.name), [archived, setArchived] = useState(map.archived ?? false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  return <form className="stack" onSubmit={async event => { event.preventDefault(); setBusy(true); setError(""); try {
    await beforeSave?.();
    onSaved(await fetch(`/api/maps/${map.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ adventureId, name, archived, sortOrder: map.sortOrder ?? 0 }) }).then(responseData<BattleMapRecord>));
  } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка сохранения"); } finally { setBusy(false); } }}>
    <label>Название карты<input value={name} onChange={event => setName(event.target.value)} maxLength={150} required /></label>
    <label className="check-label"><input type="checkbox" checked={archived} onChange={event => setArchived(event.target.checked)} />Карта в архиве</label>
    {error && <p role="alert" className="error-message">{error}</p>}<button disabled={busy} className="primary-button">Сохранить карту</button>
  </form>;
}
export function AdventureSettingsForm({ adventure, onSaved, beforeSave }: { adventure: Adventure; onSaved: (adventure: Adventure) => void; beforeSave?: () => Promise<void> }) {
  const [name, setName] = useState(adventure.name), [archived, setArchived] = useState(adventure.archived), [busy, setBusy] = useState(false), [error, setError] = useState("");
  return <form className="stack" onSubmit={async event => { event.preventDefault(); setBusy(true); setError(""); try {
    await beforeSave?.();
    onSaved(await fetch(`/api/adventures/${adventure.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, archived }) }).then(responseData<Adventure>));
  } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка сохранения"); } finally { setBusy(false); } }}>
    <label>Название приключения<input value={name} onChange={event => setName(event.target.value)} maxLength={150} required /></label>
    <label className="check-label"><input type="checkbox" checked={archived} onChange={event => setArchived(event.target.checked)} />Приключение в архиве</label>
    {error && <p role="alert" className="error-message">{error}</p>}<button disabled={busy} className="primary-button">Сохранить приключение</button>
  </form>;
}
