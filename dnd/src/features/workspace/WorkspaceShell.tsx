"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "./Icon";
import { useSettings } from "./SettingsProvider";
export function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { openSettings } = useSettings();
  return <div className="workspace"><header className="workspace-header"><Link className="workspace-brand" href="/adventures"><span className="brand-mark">D</span><span>За ширмой<small>Мастерская приключений</small></span></Link>
    <nav aria-label="Основная навигация"><Link href="/library" aria-current={pathname === "/library" ? "page" : undefined}><Icon name="library" />Библиотека</Link><Link href="/adventures" aria-current={pathname.startsWith("/adventures") ? "page" : undefined}><Icon name="adventures" />Приключения</Link><button className="icon-button" aria-label="Настройки" title="Настройки" onClick={() => openSettings()}><Icon name="settings" /></button></nav>
  </header><main className="workspace-content">{children}</main><footer className="workspace-footer">Подготовка за ширмой. Истории — за столом.</footer></div>;
}
