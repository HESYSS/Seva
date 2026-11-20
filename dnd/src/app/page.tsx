import { BattleMap } from "@/features/battle/components/BattleMap";
import { getMonsters } from "@/features/battle/repository/monsters";

export default async function Home() {
  return <BattleMap monsters={await getMonsters()} />;
}
