export type TokenKind = "hero" | "circle" | "square" | "rhombus" | "monster";
export type Token = { id: string; kind: TokenKind; label: string; x: number; y: number; hp: number | null; maxHp: number | null; initiative: number; color: string; image?: string; createdAt: number };
export type Viewport = { scale: number; offsetX: number; offsetY: number };
export type BattleState = { tokens: Token[]; selectedTokenId: string | null; turnTokenId: string | null; round: number; viewport: Viewport };
export type BattleAction = { type: "hydrate"; state: BattleState } | { type: "add"; token: Token } | { type: "move"; id: string; x: number; y: number } | { type: "select"; id: string | null } | { type: "damage"; id: string; amount: number } | { type: "heal"; id: string; amount: number } | { type: "remove"; id: string } | { type: "next-turn" } | { type: "viewport"; value: Viewport };
