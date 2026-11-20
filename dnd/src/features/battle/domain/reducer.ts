import { applyDamage } from "./hp";
import { nextTurn } from "./initiative";
import type { BattleAction, BattleState } from "./types";
export const initialBattleState: BattleState = { tokens: [], selectedTokenId: null, turnTokenId: null, viewport: { scale: 1, offsetX: 0, offsetY: 0 } };
export function battleReducer(state: BattleState, action: BattleAction): BattleState {
  switch (action.type) {
    case "hydrate": return action.state;
    case "add": return state.tokens.some(t => t.id === action.token.id) ? state : { ...state, tokens: [...state.tokens, action.token] };
    case "move": return Number.isFinite(action.x) && Number.isFinite(action.y) ? { ...state, tokens: state.tokens.map(t => t.id === action.id ? { ...t, x: action.x, y: action.y } : t) } : state;
    case "select": return { ...state, selectedTokenId: action.id };
    case "damage": {
      const tokens = state.tokens.map(t => t.id === action.id && t.hp !== null ? { ...t, hp: applyDamage(t.hp, action.amount) } : t);
      if (tokens.find(t => t.id === action.id)?.hp !== 0) return { ...state, tokens };
      const survivors = tokens.filter(t => t.id !== action.id);
      return { ...state, tokens: survivors, selectedTokenId: state.selectedTokenId === action.id ? null : state.selectedTokenId,
        turnTokenId: state.turnTokenId === action.id ? nextTurn(survivors, null) : state.turnTokenId };
    }
    case "remove": { const tokens = state.tokens.filter(t => t.id !== action.id); return { ...state, tokens, selectedTokenId: state.selectedTokenId === action.id ? null : state.selectedTokenId, turnTokenId: state.turnTokenId === action.id ? nextTurn(tokens, null) : state.turnTokenId }; }
    case "next-turn": return { ...state, turnTokenId: nextTurn(state.tokens, state.turnTokenId) };
    case "viewport": return { ...state, viewport: action.value };
  }
}
