import { BattleMap } from "@/features/battle/components/BattleMap";
import { BattleProvider } from "@/features/battle/components/BattleProvider";
import { getMonsters } from "@/features/battle/repository/monsters";

export default async function Home() {
  return <BattleProvider><BattleMap monsters={await getMonsters()} /></BattleProvider>;
}
