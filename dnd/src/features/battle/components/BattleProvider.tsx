"use client";

import { createContext, useCallback, useContext, useReducer, type Dispatch, type ReactNode } from "react";
import { battleReducer, initialBattleState } from "../domain/reducer";
import type { BattleAction, BattleState } from "../domain/types";

const BattleContext = createContext<{ state: BattleState; dispatch: Dispatch<BattleAction> } | null>(null);

export function BattleProvider({ children }: { children: ReactNode }) {
  const [state, baseDispatch] = useReducer(battleReducer, initialBattleState);
  const dispatch: Dispatch<BattleAction> = useCallback(action => baseDispatch({ ...action, event: { id: crypto.randomUUID(), at: new Date().toISOString() } }), []);
  return <BattleContext.Provider value={{ state, dispatch }}>{children}</BattleContext.Provider>;
}

export function useBattle() {
  const context = useContext(BattleContext);
  if (!context) throw new Error("BattleProvider отсутствует");
  return context;
}
