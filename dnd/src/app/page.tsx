import { BattleMap } from "@/features/battle/components/BattleMap";
import { BattleProvider } from "@/features/battle/components/BattleProvider";

export default async function Home() {
  return <BattleProvider><BattleMap /></BattleProvider>;
}
