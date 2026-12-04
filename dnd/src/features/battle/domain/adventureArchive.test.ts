import { expect, it } from "vitest";
import { archiveSchema, remapArchive, validateArchiveLinks, type AdventureArchive } from "./adventureArchive";
import { createScene } from "./scene";
import { libraryToken, type LibraryEntry } from "./library";
function fixture(): AdventureArchive {
  const mapId = crypto.randomUUID(), portraitId = crypto.randomUUID();
  const hero: LibraryEntry = { id: crypto.randomUUID(), adventureId: crypto.randomUUID(), createdAt: new Date().toISOString(), kind: "hero", name: "Лина", hp: 24, initiative: 12, armorClass: 16, resistances: [], color: "#22c55e", image: `/api/portraits/${portraitId}` };
  const token = { ...libraryToken(hero, 0), effects: [], visibleToPlayers: true, stats: { armorClass: 16, resistances: [], sourceKey: `library:${hero.id}` } };
  const scene = { ...createScene({ id: mapId, name: "Лес", width: 10, height: 10, createdAt: hero.createdAt }), tokens: [token], turnTokenId: token.id,
    journal: [{ id: crypto.randomUUID(), at: hero.createdAt, round: 1, type: "damage" as const, text: "Урон", tokenId: token.id }] };
  return { format: "dnd-adventure", version: 1, adventure: { name: "Приключение" }, portraits: [{ id: portraitId, base64: "AA==" }], library: [{ id: hero.id, data: hero, source: null }], scenes: [scene],
    maps: [{ id: mapId, name: "Лес", width: 10, height: 10, archived: false, sortOrder: 0, images: [{ variant: "gm", mimeType: "image/png", base64: "AA==" }, { variant: "players", mimeType: "image/png", base64: "AA==" }] }] };
}
it("remaps every scene and library reference without changing combat state", () => {
  const original = archiveSchema.parse(fixture()); validateArchiveLinks(original);
  const copy = remapArchive(original); validateArchiveLinks(copy);
  expect(copy.maps[0].id).not.toBe(original.maps[0].id);
  expect(copy.scenes[0].mapId).toBe(copy.maps[0].id);
  expect(copy.scenes[0].tokens[0].stats.sourceKey).toBe(`library:${copy.library[0].id}`);
  expect(copy.scenes[0].turnTokenId).toBe(copy.scenes[0].tokens[0].id);
  expect(copy.scenes[0].journal[0].tokenId).toBe(copy.scenes[0].tokens[0].id);
  expect(copy.scenes[0].tokens[0].image).toBe(`/api/portraits/${copy.portraits[0].id}`);
  expect(copy.scenes[0].tokens[0].hp).toBe(24);
});
it("rejects missing portrait and map references and unsupported versions", () => {
  const archive = fixture();
  expect(() => validateArchiveLinks({ ...archive, portraits: [] })).toThrow(/портрет/);
  expect(() => validateArchiveLinks({ ...archive, maps: [] })).toThrow(/карта/);
  expect(archiveSchema.safeParse({ ...archive, version: 2 }).success).toBe(false);
});
