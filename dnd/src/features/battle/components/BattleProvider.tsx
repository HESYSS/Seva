"use client";

import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from "react";
import { battleReducer, initialBattleState } from "../domain/reducer";
import type { BattleAction, BattleState } from "../domain/types";

const BattleContext = createContext<{ state: BattleState; dispatch: Dispatch<BattleAction> } | null>(null);

export function BattleProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(battleReducer, initialBattleState);
  return <BattleContext.Provider value={{ state, dispatch }}>{children}</BattleContext.Provider>;
}

export function useBattle() {
  const context = useContext(BattleContext);
  if (!context) throw new Error("BattleProvider отсутствует");
  return context;
}
