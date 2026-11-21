import { applyDamage, applyHealing } from "./hp";
import { advanceAfterRemoval, advanceTurn } from "./initiative";
import type { BattleAction, BattleState } from "./types";
export const initialBattleState: BattleState = { tokens: [], selectedTokenId: null, turnTokenId: null, round: 1, viewport: { scale: 1, offsetX: 0, offsetY: 0 } };
export function battleReducer(state: BattleState, action: BattleAction): BattleState {
  switch (action.type) {
    case "hydrate": return action.state;
    case "add": return state.tokens.some(t => t.id === action.token.id) ? state : { ...state, tokens: [...state.tokens, action.token] };
    case "move": return Number.isFinite(action.x) && Number.isFinite(action.y) ? { ...state, tokens: state.tokens.map(t => t.id === action.id ? { ...t, x: action.x, y: action.y } : t) } : state;
    case "select": return { ...state, selectedTokenId: action.id };
    case "damage": {
      const target = state.tokens.find(token => token.id === action.id);
      if (!target || target.hp === null || target.hp === 0) return state;
      const tokens = state.tokens.map(token => token.id === action.id ? { ...token, hp: applyDamage(target.hp!, action.amount) } : token);
      if (tokens.find(token => token.id === action.id)?.hp !== 0 || state.turnTokenId !== action.id) return { ...state, tokens };
      const next = advanceAfterRemoval(state.tokens, tokens, action.id);
      return { ...state, tokens, turnTokenId: next.id, round: state.round + Number(next.wrapped) };
    }
    case "heal": {
      const target = state.tokens.find(token => token.id === action.id);
      if (!target || target.hp === null || target.maxHp === null) return state;
      return { ...state, tokens: state.tokens.map(token => token.id === action.id ? { ...token, hp: applyHealing(target.hp!, target.maxHp!, action.amount) } : token) };
    }
    case "set-hp": {
      if (!Number.isInteger(action.hp) || !Number.isInteger(action.maxHp) || action.hp < 0 || action.maxHp < 0) return state;
      const target = state.tokens.find(token => token.id === action.id);
      if (!target) return state;
      const tokens = state.tokens.map(token => token.id === action.id ? { ...token, hp: Math.min(action.hp, action.maxHp), maxHp: action.maxHp } : token);
      if (state.turnTokenId !== action.id || target.hp === 0 || tokens.find(token => token.id === action.id)?.hp !== 0) return { ...state, tokens };
      const next = advanceAfterRemoval(state.tokens, tokens, action.id);
      return { ...state, tokens, turnTokenId: next.id, round: state.round + Number(next.wrapped) };
    }
    case "set-initiative": return Number.isFinite(action.value) ? { ...state, tokens: state.tokens.map(token => token.id === action.id ? { ...token, initiative: action.value } : token) } : state;
    case "upsert-effect": {
      const effect = { ...action.effect, name: action.effect.name.trim() };
      if (!effect.name || effect.name.length > 100 || effect.remainingRounds !== null && (!Number.isInteger(effect.remainingRounds) || effect.remainingRounds < 0)) return state;
      return { ...state, tokens: state.tokens.map(token => {
        if (token.id !== action.id) return token;
        const existing = token.effects ?? [];
        if (!existing.some(item => item.id === effect.id) && existing.length >= 50) return token;
        return { ...token, effects: existing.some(item => item.id === effect.id) ? existing.map(item => item.id === effect.id ? effect : item) : [...existing, effect] };
      }) };
    }
    case "remove-effect": return { ...state, tokens: state.tokens.map(token => token.id === action.id ? { ...token, effects: (token.effects ?? []).filter(item => item.id !== action.effectId) } : token) };
    case "remove": {
      if (!state.tokens.some(token => token.id === action.id)) return state;
      const tokens = state.tokens.filter(token => token.id !== action.id);
      const next = state.turnTokenId === action.id ? advanceAfterRemoval(state.tokens, tokens, action.id) : null;
      return { ...state, tokens, selectedTokenId: state.selectedTokenId === action.id ? null : state.selectedTokenId,
        turnTokenId: next ? next.id : state.turnTokenId, round: state.round + Number(next?.wrapped ?? false) };
    }
    case "next-turn": {
      const next = advanceTurn(state.tokens, state.turnTokenId);
      return { ...state, turnTokenId: next.id, round: state.round + Number(next.wrapped) };
    }
    case "viewport": return { ...state, viewport: action.value };
  }
}
