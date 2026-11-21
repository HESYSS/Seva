import { applyDamage, applyHealing } from "./hp";
import { advanceAfterRemoval, advanceTurn } from "./initiative";
import type { BattleAction, BattleState, JournalEntry } from "./types";
export const initialBattleState: BattleState = { tokens: [], selectedTokenId: null, turnTokenId: null, round: 1, journal: [], viewport: { scale: 1, offsetX: 0, offsetY: 0 } };
function record(state: BattleState, action: BattleAction, type: JournalEntry["type"], text: string, tokenId?: string, round = state.round): BattleState {
  if (!action.event) return state;
  const entry: JournalEntry = { id: action.event.id, at: action.event.at, round, type, text, tokenId };
  return { ...state, journal: [...state.journal, entry].slice(-10000) };
}
export function battleReducer(state: BattleState, action: BattleAction): BattleState {
  switch (action.type) {
    case "hydrate": return action.state;
    case "add": return state.tokens.some(t => t.id === action.token.id) ? state : record({ ...state, tokens: [...state.tokens, action.token] }, action, "note", `Добавлен: ${action.token.label}`, action.token.id);
    case "move": return Number.isFinite(action.x) && Number.isFinite(action.y) ? { ...state, tokens: state.tokens.map(t => t.id === action.id ? { ...t, x: action.x, y: action.y } : t) } : state;
    case "select": return { ...state, selectedTokenId: action.id };
    case "damage": {
      const target = state.tokens.find(token => token.id === action.id);
      if (!target || target.hp === null || target.hp === 0) return state;
      const hp = applyDamage(target.hp, action.amount);
      if (hp === target.hp) return state;
      const tokens = state.tokens.map(token => token.id === action.id ? { ...token, hp } : token);
      if (hp !== 0 || state.turnTokenId !== action.id) return record({ ...state, tokens }, action, "damage", `${target.label}: урон ${action.amount}, HP ${target.hp} → ${hp}`, action.id);
      const next = advanceAfterRemoval(state.tokens, tokens, action.id);
      return record({ ...state, tokens, turnTokenId: next.id, round: state.round + Number(next.wrapped) }, action, "damage", `${target.label}: урон ${action.amount}, HP ${target.hp} → ${hp}`, action.id, state.round);
    }
    case "heal": {
      const target = state.tokens.find(token => token.id === action.id);
      if (!target || target.hp === null || target.maxHp === null) return state;
      const hp = applyHealing(target.hp, target.maxHp, action.amount);
      if (hp === target.hp) return state;
      return record({ ...state, tokens: state.tokens.map(token => token.id === action.id ? { ...token, hp } : token) }, action, "healing", `${target.label}: лечение ${action.amount}, HP ${target.hp} → ${hp}`, action.id);
    }
    case "set-hp": {
      if (!Number.isInteger(action.hp) || !Number.isInteger(action.maxHp) || action.hp < 0 || action.maxHp < 0) return state;
      const target = state.tokens.find(token => token.id === action.id);
      if (!target) return state;
      const hp = Math.min(action.hp, action.maxHp);
      if (target.hp === hp && target.maxHp === action.maxHp) return state;
      const tokens = state.tokens.map(token => token.id === action.id ? { ...token, hp, maxHp: action.maxHp } : token);
      if (state.turnTokenId !== action.id || target.hp === 0 || hp !== 0) return record({ ...state, tokens }, action, "note", `${target.label}: HP вручную ${hp}/${action.maxHp}`, action.id);
      const next = advanceAfterRemoval(state.tokens, tokens, action.id);
      return record({ ...state, tokens, turnTokenId: next.id, round: state.round + Number(next.wrapped) }, action, "note", `${target.label}: HP вручную ${hp}/${action.maxHp}`, action.id, state.round);
    }
    case "set-initiative": {
      const target = state.tokens.find(token => token.id === action.id);
      if (!target || !Number.isFinite(action.value) || target.initiative === action.value) return state;
      return record({ ...state, tokens: state.tokens.map(token => token.id === action.id ? { ...token, initiative: action.value } : token) }, action, "note", `${target.label}: инициатива ${action.value}`, action.id);
    }
    case "upsert-effect": {
      const effect = { ...action.effect, name: action.effect.name.trim() };
      if (!effect.name || effect.name.length > 100 || effect.remainingRounds !== null && (!Number.isInteger(effect.remainingRounds) || effect.remainingRounds < 0)) return state;
      const target = state.tokens.find(token => token.id === action.id);
      if (!target) return state;
      const existing = target.effects ?? [];
      const prior = existing.find(item => item.id === effect.id);
      if (!prior && existing.length >= 50 || prior?.name === effect.name && prior.remainingRounds === effect.remainingRounds) return state;
      const effects = prior ? existing.map(item => item.id === effect.id ? effect : item) : [...existing, effect];
      return record({ ...state, tokens: state.tokens.map(token => token.id === action.id ? { ...token, effects } : token) }, action, "status", `${target.label}: ${prior ? "изменён" : "добавлен"} статус «${effect.name}»`, action.id);
    }
    case "remove-effect": {
      const target = state.tokens.find(token => token.id === action.id);
      const effect = target?.effects?.find(item => item.id === action.effectId);
      if (!target || !effect) return state;
      return record({ ...state, tokens: state.tokens.map(token => token.id === action.id ? { ...token, effects: (token.effects ?? []).filter(item => item.id !== action.effectId) } : token) }, action, "status", `${target.label}: снят статус «${effect.name}»`, action.id);
    }
    case "remove": {
      const target = state.tokens.find(token => token.id === action.id);
      if (!target) return state;
      const tokens = state.tokens.filter(token => token.id !== action.id);
      const next = state.turnTokenId === action.id ? advanceAfterRemoval(state.tokens, tokens, action.id) : null;
      return record({ ...state, tokens, selectedTokenId: state.selectedTokenId === action.id ? null : state.selectedTokenId,
        turnTokenId: next ? next.id : state.turnTokenId, round: state.round + Number(next?.wrapped ?? false) }, action, "note", `Удалён: ${target.label}`, action.id, state.round);
    }
    case "next-turn": {
      const next = advanceTurn(state.tokens, state.turnTokenId);
      const result = { ...state, turnTokenId: next.id, round: state.round + Number(next.wrapped) };
      if (!next.id) return result;
      const name = state.tokens.find(token => token.id === next.id)?.label ?? "существо";
      return record(result, action, next.wrapped ? "round" : "turn", next.wrapped ? `Раунд ${result.round}: ход ${name}` : `Ход: ${name}`, next.id);
    }
    case "viewport": return { ...state, viewport: action.value };
  }
}
