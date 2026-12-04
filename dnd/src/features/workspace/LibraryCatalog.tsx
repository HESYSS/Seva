"use client";
import { useEffect, useState } from "react";
import type { Adventure } from "../battle/domain/adventure";
import type { LibraryData, LibraryEntry } from "../battle/domain/library";
import { libraryUrl, responseData } from "../battle/client/http";
import { JsonImporter } from "../battle/components/JsonImporter";
import { EntryEditor, blankEntry } from "./EntryEditor";
import { Dialog } from "./Dialog";
import { Icon } from "./Icon";

function CopyDialog({ ids, onClose, onDone }: { ids: string[]; onClose: () => void; onDone: (name: string) => void }) {
  const [adventures, setAdventures] = useState<Adventure[]>([]), [selected, setSelected] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  useEffect(() => { let cancelled = false; fetch("/api/adventures").then(responseData<Adventure[]>).then(items => { if (!cancelled) { setAdventures(items.filter(item => !item.archived)); setSelected(items.find(item => !item.archived)?.id ?? ""); } }).catch(() => { if (!cancelled) setError("Не удалось загрузить приключения"); }); return () => { cancelled = true; }; }, []);
  return <Dialog title="Добавить в приключение" onClose={() => { if (!busy) onClose(); }}><form className="stack" onSubmit={async event => { event.preventDefault(); setBusy(true); setError(""); try {
    await fetch(`/api/adventures/${selected}/copy`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) }).then(responseData);
    onDone(adventures.find(item => item.id === selected)?.name ?? "приключение"); onClose();
  } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка копирования"); } finally { setBusy(false); } }}>
    <p className="muted">Будет создано независимых копий: {ids.length}. Повторное добавление создаст новые записи.</p>
    <label>Приключение<select value={selected} onChange={event => setSelected(event.target.value)} disabled={busy}>{!adventures.length && <option value="">Нет доступных приключений</option>}{adventures.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
    {error && <p role="alert" className="error-message">{error}</p>}<button className="primary-button" disabled={!selected || busy}>{busy ? "Копирование…" : "Добавить копии"}</button>
  </form></Dialog>;
}
export function LibraryCatalog({ adventureId = null }: { adventureId?: string | null }) {
  const [entries, setEntries] = useState<LibraryEntry[]>([]), [kind, setKind] = useState<LibraryData["kind"]>("hero");
  const [query, setQuery] = useState(""), [loading, setLoading] = useState(true), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<{ data: LibraryData; id?: string } | null>(null), [importOpen, setImportOpen] = useState(false), [copyIds, setCopyIds] = useState<string[] | null>(null), [selection, setSelection] = useState<string[]>([]);
  useEffect(() => { let cancelled = false; fetch(libraryUrl(adventureId)).then(responseData<LibraryEntry[]>).then(items => { if (!cancelled) setEntries(items); }).catch(() => { if (!cancelled) setError("Библиотека недоступна. Проверьте подключение к базе."); }).finally(() => { if (!cancelled) setLoading(false); }); return () => { cancelled = true; }; }, [adventureId]);
  async function save(data: LibraryData) {
    const saved = await fetch(libraryUrl(adventureId), { method: editor?.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, id: editor?.id }) }).then(responseData<LibraryEntry>);
    setEntries(items => editor?.id ? items.map(item => item.id === saved.id ? saved : item) : [...items, saved]); setNotice("Запись сохранена.");
  }
  const visible = entries.filter(entry => entry.kind === kind && entry.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  return <section aria-label={adventureId ? "Библиотека приключения" : "Общая библиотека"}>
    <div className="catalog-toolbar"><div className="segment-control" aria-label="Тип записей"><button aria-pressed={kind === "hero"} onClick={() => { setKind("hero"); setSelection([]); }}><Icon name="hero" />Герои <span>{entries.filter(item => item.kind === "hero").length}</span></button><button aria-pressed={kind === "monster"} onClick={() => { setKind("monster"); setSelection([]); }}><Icon name="monster" />Существа <span>{entries.filter(item => item.kind === "monster").length}</span></button></div>
      <div className="toolbar-actions"><button className="secondary-button" disabled={loading} onClick={() => setImportOpen(true)}>Импорт JSON</button><button className="primary-button" disabled={loading} onClick={() => setEditor({ data: blankEntry(kind) })}><Icon name="plus" />{kind === "hero" ? "Создать героя" : "Создать существо"}</button></div>
    </div>
    <div className="search-row"><label className="search-field"><span className="sr-only">Поиск по библиотеке</span><input type="search" placeholder={kind === "hero" ? "Найти героя по имени…" : "Найти существо…"} value={query} onChange={event => setQuery(event.target.value)} /></label><span className="muted">Найдено: {visible.length}</span></div>
    {notice && <p role="status" className="success-message">{notice}</p>}{error && <p role="alert" className="error-message">{error}</p>}
    {!adventureId && !!selection.length && <div className="selection-bar"><span>Выбрано: {selection.length}</span><button className="primary-button" onClick={() => setCopyIds(selection)}>Добавить в приключение</button><button className="text-button" onClick={() => setSelection([])}>Снять выбор</button></div>}
    {loading ? <div className="empty-state" role="status">Загрузка библиотеки…</div> : !visible.length ? <div className="empty-state"><Icon name={kind === "hero" ? "hero" : "monster"} /><h2>{query ? "Ничего не найдено" : kind === "hero" ? "Соберите свою группу" : "Подготовьте встречу"}</h2><p>{query ? "Попробуйте другое имя." : "Создайте запись или загрузите существ из JSON."}</p></div> : <div className="entry-grid">{visible.map(entry => <article className="entry-card" key={entry.id}>
      {!adventureId && <label className="card-checkbox"><input type="checkbox" aria-label={`Выбрать: ${entry.name}`} checked={selection.includes(entry.id)} onChange={event => setSelection(items => event.target.checked ? [...items, entry.id] : items.filter(id => id !== entry.id))} /></label>}
      <div className="entry-avatar" style={{ borderColor: entry.color, backgroundImage: entry.image ? `url("${entry.image}")${entry.kind === "monster" ? ", url(/monster-fallback.svg)" : ""}` : undefined }}>{!entry.image && <Icon name={entry.kind === "hero" ? "hero" : "monster"} />}</div>
      <div className="entry-kind">{entry.kind === "hero" ? "Герой" : "Существо"}</div><h2>{entry.name}</h2><div className="entry-stats"><span><small>Здоровье</small>{entry.hpFormula || entry.hp}</span><span><small>Защита</small>{entry.armorClass ?? "—"}</span><span><small>{entry.kind === "hero" ? "Инициатива" : "Мод. иниц."}</small>{entry.initiative}</span></div>
      <div className="card-actions"><button className="secondary-button" onClick={() => setEditor({ data: entry, id: entry.id })}>Изменить</button>{!adventureId && <button className="text-button" onClick={() => setCopyIds([entry.id])}>В приключение →</button>}</div>
    </article>)}</div>}
    {editor && <EntryEditor initial={editor.data} adventureId={adventureId} onSave={save} onClose={() => setEditor(null)} />}
    {importOpen && <Dialog title="Импорт существ из JSON" onClose={() => setImportOpen(false)}><JsonImporter expanded adventureId={adventureId} entries={entries} onImported={items => { setEntries(items); setKind("monster"); }} /></Dialog>}
    {copyIds && <CopyDialog ids={copyIds} onClose={() => setCopyIds(null)} onDone={name => { setNotice(`Копии добавлены: ${name}.`); setSelection([]); }} />}
  </section>;
}
