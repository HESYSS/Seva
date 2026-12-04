"use client";
import { useEffect, useRef, type ReactNode } from "react";
export function Dialog({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current!; const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null; dialog.showModal(); return () => { dialog.close(); previous?.focus(); }; }, []);
  return <dialog ref={ref} className={`workspace-dialog ${wide ? "wide" : ""}`} aria-label={title} onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => {
    const box = event.currentTarget.getBoundingClientRect();
    if (event.target === event.currentTarget && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) onClose();
  }}>
    <header className="dialog-header"><h2>{title}</h2><button className="icon-button" aria-label="Закрыть окно" onClick={onClose}>×</button></header>
    <div className="dialog-body">{children}</div>
  </dialog>;
}
