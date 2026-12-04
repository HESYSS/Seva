import { notFound } from "next/navigation";
import { BattleProvider } from "@/features/battle/components/BattleProvider";
import { BattleMap } from "@/features/battle/components/BattleMap";
import { getMonsters } from "@/features/battle/repository/monsters";
export default async function BattlePage({ params }: { params: Promise<{ id: string; mapId: string }> }) {
  const { id, mapId } = await params;
  if (![id, mapId].every(value => /^[0-9a-f-]{36}$/i.test(value))) notFound();
  return <BattleProvider><BattleMap monsters={await getMonsters()} initialAdventureId={id} initialMapId={mapId} /></BattleProvider>;
}
