import { notFound } from "next/navigation";
import { BattleProvider } from "@/features/battle/components/BattleProvider";
import { BattleMap } from "@/features/battle/components/BattleMap";
export default async function BattlePage({ params, searchParams }: { params: Promise<{ id: string; mapId: string }>; searchParams: Promise<{ grid?: string }> }) {
  const { id, mapId } = await params;
  const { grid } = await searchParams;
  if (![id, mapId].every(value => /^[0-9a-f-]{36}$/i.test(value))) notFound();
  return <BattleProvider key={`${id}:${mapId}`}><BattleMap initialAdventureId={id} initialMapId={mapId} initialGridEditor={grid === "1"} /></BattleProvider>;
}
