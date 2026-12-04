import { z } from "zod";
import { libraryDataSchema } from "./library";
import { sceneSchema } from "./sceneSchema";
import { gridSettingsSchema } from "./grid";
const base64 = z.string().max(14 * 1024 * 1024).regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/);
export const archiveSchema = z.object({
  format: z.literal("dnd-adventure"), version: z.literal(1),
  adventure: z.object({ name: z.string().trim().min(1).max(150) }),
  maps: z.array(z.object({ id: z.uuid(), name: z.string().trim().min(1).max(150), width: z.number().int().positive(), height: z.number().int().positive(), archived: z.boolean(), sortOrder: z.number().int().min(-100000).max(100000), grid: gridSettingsSchema.optional(),
    images: z.array(z.object({ variant: z.enum(["gm", "players"]), mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]), base64 })).length(2) })).max(200),
  portraits: z.array(z.object({ id: z.uuid(), base64 })).max(1000),
  library: z.array(z.object({ id: z.uuid(), data: libraryDataSchema, source: z.unknown() })).max(1000),
  scenes: z.array(sceneSchema).max(200),
});
export type AdventureArchive = z.infer<typeof archiveSchema>;
export function validateArchiveLinks(archive: AdventureArchive) {
  const unique = (ids: string[]) => new Set(ids).size === ids.length;
  if (![archive.maps, archive.portraits, archive.library, archive.scenes].every(items => unique(items.map(item => item.id)))) throw new Error("В архиве повторяются идентификаторы");
  const maps = new Set(archive.maps.map(map => map.id)), portraits = new Set(archive.portraits.map(portrait => portrait.id)), library = new Set(archive.library.map(entry => entry.id));
  function image(value?: string) {
    if (value?.startsWith("/api/portraits/") && !portraits.has(value.slice("/api/portraits/".length))) throw new Error("В архиве отсутствует портрет");
  }
  for (const map of archive.maps) if (!unique(map.images.map(image => image.variant))) throw new Error("Повторяется вариант карты");
  for (const entry of archive.library) {
    image(entry.data.image);
    if (new TextEncoder().encode(JSON.stringify(entry.source) ?? "").length > 2 * 1024 * 1024) throw new Error("Исходный JSON существа больше 2 МБ");
  }
  if (!unique(archive.scenes.map(scene => scene.mapId))) throw new Error("Несколько боёв привязаны к одной карте");
  for (const scene of archive.scenes) {
    if (!maps.has(scene.mapId)) throw new Error("В архиве отсутствует карта сцены");
    const tokens = new Set(scene.tokens.map(token => token.id));
    if ([scene.selectedTokenId, scene.turnTokenId].some(id => id && !tokens.has(id))) throw new Error("Сцена ссылается на отсутствующий жетон");
    if (!unique(scene.journal.map(entry => entry.id))) throw new Error("Повторяются события журнала");
    for (const token of scene.tokens) {
      image(token.image);
      const source = token.stats.sourceKey;
      if (source?.startsWith("library:") && !library.has(source.slice(8))) throw new Error("Отсутствует запись библиотеки жетона");
    }
  }
}
export function remapArchive(archive: AdventureArchive, uuid: () => string = () => crypto.randomUUID()): AdventureArchive {
  const mapIds = new Map(archive.maps.map(map => [map.id, uuid()])), portraitIds = new Map(archive.portraits.map(portrait => [portrait.id, uuid()])), libraryIds = new Map(archive.library.map(entry => [entry.id, uuid()]));
  const image = (value?: string) => value?.startsWith("/api/portraits/") ? `/api/portraits/${portraitIds.get(value.slice(15))}` : value;
  return { ...archive,
    maps: archive.maps.map(map => ({ ...map, id: mapIds.get(map.id)! })),
    portraits: archive.portraits.map(portrait => ({ ...portrait, id: portraitIds.get(portrait.id)! })),
    library: archive.library.map(entry => ({ ...entry, id: libraryIds.get(entry.id)!, data: { ...entry.data, image: image(entry.data.image) } })),
    scenes: archive.scenes.map(scene => {
      const tokenIds = new Map<string, string>();
      const tokenId = (id: string) => { if (!tokenIds.has(id)) tokenIds.set(id, uuid()); return tokenIds.get(id)!; };
      return { ...scene, id: uuid(), mapId: mapIds.get(scene.mapId)!, version: 0, updatedAt: new Date().toISOString(),
        selectedTokenId: scene.selectedTokenId ? tokenId(scene.selectedTokenId) : null, turnTokenId: scene.turnTokenId ? tokenId(scene.turnTokenId) : null,
        tokens: scene.tokens.map(token => ({ ...token, id: tokenId(token.id), image: image(token.image), effects: token.effects.map(effect => ({ ...effect, id: uuid() })),
          stats: { ...token.stats, sourceKey: token.stats.sourceKey?.startsWith("library:") ? `library:${libraryIds.get(token.stats.sourceKey.slice(8))}` : token.stats.sourceKey } })),
        journal: scene.journal.map(entry => ({ ...entry, id: uuid(), ...(entry.tokenId ? { tokenId: tokenId(entry.tokenId) } : {}) })),
      };
    }),
  };
}
