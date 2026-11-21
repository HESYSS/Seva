export type TokenKind = "hero" | "circle" | "square" | "rhombus" | "monster";
export type StatusEffect = { id: string; name: string; remainingRounds: number | null };
export type JournalEntry = { id: string; at: string; round: number; type: "damage" | "healing" | "status" | "turn" | "round" | "note"; text: string; tokenId?: string };
export type TokenStats = { armorClass: number | null; resistances: string[]; sourceKey?: string };
export type Token = { id: string; kind: TokenKind; label: string; x: number; y: number; hp: number | null; maxHp: number | null; initiative: number; color: string; image?: string; createdAt: number; stats?: TokenStats; effects?: StatusEffect[] };
export type Viewport = { scale: number; offsetX: number; offsetY: number };
export type BattleState = { tokens: Token[]; selectedTokenId: string | null; turnTokenId: string | null; round: number; journal: JournalEntry[]; viewport: Viewport };
export type BattleAction = ({ type: "hydrate"; state: BattleState } | { type: "add"; token: Token } | { type: "move"; id: string; x: number; y: number } | { type: "select"; id: string | null } | { type: "damage"; id: string; amount: number } | { type: "heal"; id: string; amount: number } | { type: "set-hp"; id: string; hp: number; maxHp: number } | { type: "set-initiative"; id: string; value: number } | { type: "upsert-effect"; id: string; effect: StatusEffect } | { type: "remove-effect"; id: string; effectId: string } | { type: "remove"; id: string } | { type: "next-turn" } | { type: "viewport"; value: Viewport }) & { event?: { id: string; at: string } };
