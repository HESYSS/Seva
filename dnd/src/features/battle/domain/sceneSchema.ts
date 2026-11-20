import { z } from "zod";

const status = z.object({ id: z.uuid(), name: z.string().trim().min(1).max(100), remainingRounds: z.number().int().nonnegative().nullable() });
const token = z.object({
  id: z.uuid(), kind: z.enum(["hero", "circle", "square", "rhombus", "monster"]), label: z.string().trim().min(1).max(150),
  x: z.number().finite(), y: z.number().finite(), hp: z.number().int().nonnegative().nullable(), maxHp: z.number().int().nonnegative().nullable(),
  initiative: z.number().finite(), color: z.string().regex(/^#[0-9a-fA-F]{6}$/), image: z.string().max(500).optional(), createdAt: z.number().int().nonnegative(),
  effects: z.array(status).max(50), stats: z.object({ armorClass: z.number().int().nullable(), resistances: z.array(z.string().max(100)).max(50), sourceKey: z.string().max(150).optional() }),
  visibleToPlayers: z.boolean(),
}).refine(value => value.hp === null && value.maxHp === null || value.hp !== null && value.maxHp !== null && value.hp <= value.maxHp,
  { message: "HP превышает максимум" });

export const sceneSchema = z.object({
  id: z.uuid(), mapId: z.uuid(), name: z.string().trim().min(1).max(150), round: z.number().int().positive(), version: z.number().int().nonnegative(),
  tokens: z.array(token).max(500), selectedTokenId: z.uuid().nullable(), turnTokenId: z.uuid().nullable(),
  viewport: z.object({ scale: z.number().finite().positive(), offsetX: z.number().finite(), offsetY: z.number().finite() }),
  journal: z.array(z.object({ id: z.uuid(), at: z.iso.datetime(), round: z.number().int().positive(), type: z.enum(["damage", "healing", "status", "turn", "round", "note"]), text: z.string().max(500), tokenId: z.uuid().optional() })).max(10000),
  updatedAt: z.iso.datetime(),
}).refine(value => new Set(value.tokens.map(token => token.id)).size === value.tokens.length, { message: "Повторяющиеся ID токенов" });
