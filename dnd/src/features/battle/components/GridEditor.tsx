"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DEFAULT_GRID, gridSettingsSchema, shiftGrid, type GridSettings } from "../domain/grid";

export function GridEditor({ grid, scale, mapName, onChange, onSave, onCancel, externalError }: {
  grid: GridSettings; scale: number; mapName: string; onChange: (value: GridSettings) => void; onSave: () => Promise<void>; onCancel: () => void; externalError?: string;
}) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const panel = useRef<HTMLElement>(null);
  const drag = useRef<{ x: number; y: number; scale: number; grid: GridSettings } | null>(null);
  useEffect(() => { panel.current?.focus(); }, []);
  useEffect(() => {
    function keyDown(event: KeyboardEvent) {
      if (busy || document.querySelector("dialog[open]")) return;
      if (event.key === "Escape") { event.preventDefault(); onCancel(); return; }
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(event.target.tagName))) return;
      const directions: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const delta = directions[event.key];
      if (delta) { event.preventDefault(); const step = event.shiftKey ? 10 : 1; onChange(shiftGrid(grid, delta[0] * step, delta[1] * step)); }
    }
    window.addEventListener("keydown", keyDown); return () => window.removeEventListener("keydown", keyDown);
  }, [busy, grid, onChange, onCancel]);
  return <>
    <div className="grid-adjust-surface" aria-label="Перетаскивание сетки" onPointerDown={event => {
      event.stopPropagation(); if (busy || event.button !== 0) return;
      drag.current = { x: event.clientX, y: event.clientY, scale, grid }; event.currentTarget.setPointerCapture(event.pointerId); panel.current?.focus();
    }} onPointerMove={event => {
      event.stopPropagation(); if (!drag.current || busy) return;
      onChange(shiftGrid(drag.current.grid, (event.clientX - drag.current.x) / drag.current.scale, (event.clientY - drag.current.y) / drag.current.scale));
    }} onPointerUp={event => { event.stopPropagation(); drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }} />
    {typeof document !== "undefined" && createPortal(<section ref={panel} tabIndex={-1} aria-label="Настройка сетки" className="grid-editor" aria-busy={busy} onPointerDown={event => event.stopPropagation()} onPointerMove={event => event.stopPropagation()} onWheel={event => event.stopPropagation()}>
      <header><div><h2>Настройка сетки</h2><p>{mapName}</p></div><button type="button" aria-label="Отменить настройку" disabled={busy} onClick={onCancel}>×</button></header>
      <form onSubmit={async event => {
        event.preventDefault(); if (busy) return;
        if (!gridSettingsSchema.safeParse(grid).success) { setError("Размер клетки: 8–500 px. Проверьте сдвиг и прозрачность."); return; }
        setBusy(true); setError("");
        try { await onSave(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Не удалось сохранить сетку"); } finally { setBusy(false); }
      }}>
        <div className="grid-editor-fields"><fieldset disabled={busy}>
          <label className="grid-check"><input type="checkbox" checked={grid.visible} onChange={event => onChange({ ...grid, visible: event.target.checked })} />Показывать сетку</label>
          <label>Размер клетки, px<div className="grid-size-input"><button type="button" aria-label="Уменьшить клетку" onClick={() => onChange({ ...grid, size: Math.max(8, grid.size - 1) })}>−</button><input aria-label="Размер клетки, px" type="number" min="8" max="500" step="1" value={grid.size} onChange={event => onChange({ ...grid, size: Number(event.target.value) })} /><button type="button" aria-label="Увеличить клетку" onClick={() => onChange({ ...grid, size: Math.min(500, grid.size + 1) })}>+</button></div></label>
          <input aria-label="Размер клетки ползунком" type="range" min="8" max="500" step="1" value={grid.size} onChange={event => onChange({ ...grid, size: Number(event.target.value) })} />
          <div className="grid-offsets"><label>Сдвиг X, px<input type="number" min="-100000" max="100000" step="0.01" value={grid.offsetX} onChange={event => onChange({ ...grid, offsetX: Number(event.target.value) })} /></label><label>Сдвиг Y, px<input type="number" min="-100000" max="100000" step="0.01" value={grid.offsetY} onChange={event => onChange({ ...grid, offsetY: Number(event.target.value) })} /></label></div>
          <div className="grid-nudge" aria-label="Точный сдвиг сетки">{([[-1, 0, "влево", "←"], [0, -1, "вверх", "↑"], [0, 1, "вниз", "↓"], [1, 0, "вправо", "→"]] as const).map(([dx, dy, label, icon]) => <button key={label} type="button" aria-label={`Сдвинуть сетку ${label}`} onClick={() => onChange(shiftGrid(grid, dx, dy))}>{icon}</button>)}</div>
          <label className="grid-color">Цвет линий<input type="color" value={grid.color} onChange={event => onChange({ ...grid, color: event.target.value })} /></label>
          <label>Прозрачность линий: {Math.round(grid.opacity * 100)}%<input aria-label="Прозрачность линий" type="range" min="0" max="100" step="1" value={Math.round(grid.opacity * 100)} onChange={event => onChange({ ...grid, opacity: Number(event.target.value) / 100 })} /></label>
          <p className="grid-editor-hint">Перетаскивайте сетку на карте.<br />Стрелки — 1 px · Shift — 10 px<br />Z + колесо — масштаб к курсору<br />Размеры — в пикселях изображения.</p>
          <button type="button" className="grid-reset" onClick={() => onChange({ ...DEFAULT_GRID })}>Сбросить настройки</button>
        </fieldset></div>
        {(error || externalError) && <p role="alert" className="grid-editor-error">{error || externalError}</p>}
        <div className="grid-editor-actions"><button type="button" disabled={busy} onClick={onCancel}>Отмена</button><button type="submit" disabled={busy}>{busy ? "Сохранение…" : "Сохранить сетку"}</button></div>
      </form>
    </section>, document.body)}
  </>;
}
