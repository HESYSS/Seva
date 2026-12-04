"use client";
import { useEffect, useState } from "react";
import { libraryBase, responseData } from "../client/http";

export function PortraitEditor({ adventureId, image, color, onChange, onBusyChange }: { adventureId: string | null; image?: string; color: string; onChange: (image?: string) => void; onBusyChange?: (busy: boolean) => void }) {
  const [file, setFile] = useState<File | null>(null), [preview, setPreview] = useState("");
  const [dimensions, setDimensions] = useState({ width: 1, height: 1 });
  const [x, setX] = useState(0.5), [y, setY] = useState(0.5), [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file), image = new Image();
    image.onload = () => { setDimensions({ width: image.naturalWidth, height: image.naturalHeight }); setPreview(url); };
    image.onerror = () => setError("Не удалось прочитать изображение"); image.src = url;
    return () => { image.onload = null; image.onerror = null; URL.revokeObjectURL(url); };
  }, [file]);
  async function apply() {
    if (!file) return; setBusy(true); onBusyChange?.(true); setError("");
    try {
      const form = new FormData(); form.set("image", file); form.set("x", String(x)); form.set("y", String(y)); form.set("zoom", String(zoom));
      const saved = await fetch(`${libraryBase(adventureId)}/portraits`, { method: "POST", body: form }).then(responseData<{ image: string }>);
      onChange(saved.image); setFile(null); setPreview("");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка загрузки"); }
    finally { setBusy(false); onBusyChange?.(false); }
  }
  const side = Math.min(dimensions.width, dimensions.height) / zoom;
  return <fieldset className="space-y-2 border-t border-neutral-600 pt-2" disabled={busy}>
    <legend className="px-1">Портрет</legend>
    <div role="img" aria-label="Предпросмотр портрета" className="mx-auto h-40 w-40 rounded-full border-4 border-neutral-600 bg-cover bg-center" style={{ backgroundColor: color, backgroundImage: preview || image ? `url(${preview || image})` : undefined,
      ...(preview ? { backgroundSize: `${dimensions.width / side * 152}px ${dimensions.height / side * 152}px`, backgroundPosition: `${x * 100}% ${y * 100}%` } : {}) }} />
    <label className="block">Файл портрета<input className="mt-1 w-full text-xs" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => {
      const chosen = event.target.files?.[0]; setError(""); setPreview(""); setFile(null);
      if (!chosen) return;
      if (chosen.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(chosen.type)) { setError("Используйте JPEG, PNG или WebP до 5 МБ"); return; }
      setX(0.5); setY(0.5); setZoom(1); setFile(chosen);
    }} /></label>
    {file && preview && <>
      <label className="block">Масштаб портрета<input className="w-full" type="range" min="1" max="4" step="0.01" value={zoom} onChange={event => setZoom(Number(event.target.value))} /></label>
      <label className="block">Положение по горизонтали<input className="w-full" type="range" min="0" max="1" step="0.01" value={x} onChange={event => setX(Number(event.target.value))} /></label>
      <label className="block">Положение по вертикали<input className="w-full" type="range" min="0" max="1" step="0.01" value={y} onChange={event => setY(Number(event.target.value))} /></label>
      <button type="button" className="w-full rounded bg-neutral-700 p-2" onClick={() => void apply()}>{busy ? "Загрузка…" : "Применить портрет"}</button>
      <p className="text-xs text-neutral-400">Примените портрет перед сохранением героя.</p>
    </>}
    {image && <button type="button" className="rounded border border-neutral-600 p-2" onClick={() => { onChange(undefined); setFile(null); setPreview(""); }}>Убрать портрет</button>}
    {error && <p role="alert" className="text-red-300">{error}</p>}
  </fieldset>;
}
