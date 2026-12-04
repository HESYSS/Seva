import { WorkspaceShell } from "@/features/workspace/WorkspaceShell";
import { LibraryCatalog } from "@/features/workspace/LibraryCatalog";
export default function LibraryPage() {
  return <WorkspaceShell><div className="page-heading"><div><p className="eyebrow">Коллекция мастера</p><h1>Библиотека</h1><p className="muted">Герои и существа для ваших историй. Добавляйте независимые копии в приключения.</p></div></div><LibraryCatalog /></WorkspaceShell>;
}
