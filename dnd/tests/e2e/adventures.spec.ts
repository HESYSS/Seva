import { expect, test, type APIRequestContext } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { libraryToken } from "../../src/features/battle/domain/library";

async function createAdventure(request: APIRequestContext, prefix: string) {
  const response = await request.post("/api/adventures", { data: { name: `${prefix} ${Date.now()}` } });
  expect(response.ok()).toBe(true); return response.json();
}
async function createMap(request: APIRequestContext, adventureId: string, name: string) {
  const response = await request.post("/api/maps", { multipart: { name, adventureId, image: { name: "map.jpg", mimeType: "image/jpeg", buffer: await readFile("public/maps/battle.jpg") } } });
  expect(response.ok()).toBe(true); return response.json();
}
const heroData = { kind: "hero", name: "Лина", hp: 24, initiative: 15, armorClass: 16, resistances: ["холод"], color: "#22c55e" };
const battleUrl = (adventure: string, map: string) => `/adventures/${adventure}/maps/${map}`;

test("карты ищутся сортируются переименовываются и архивируются в настройках", async ({ page, request }) => {
  const adventure = await createAdventure(request, "Подготовка");
  await createMap(request, adventure.id, "Лес"); await createMap(request, adventure.id, "Башня");
  await page.goto(`/adventures?adventure=${adventure.id}`);
  const cards = page.locator(".map-card");
  await page.getByRole("button", { name: "Ниже: Лес", exact: true }).click();
  await expect(cards.first().getByRole("heading", { name: "Башня", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Настройки карты: Башня", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Настройки", exact: true });
  await settings.getByLabel("Название карты").fill("Старая башня");
  await settings.getByRole("button", { name: "Сохранить карту", exact: true }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("searchbox", { name: "Поиск карт" }).fill("старая");
  await expect(cards).toHaveCount(1);
  await page.getByRole("button", { name: "Настройки карты: Старая башня", exact: true }).click();
  await settings.getByRole("checkbox", { name: "Карта в архиве" }).check();
  await settings.getByRole("button", { name: "Сохранить карту", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(cards).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Архив карт", exact: true }).check();
  await expect(cards).toHaveCount(1);
  await page.getByRole("button", { name: "Настройки приключения", exact: true }).click();
  await settings.getByRole("checkbox", { name: "Приключение в архиве" }).check();
  await settings.getByRole("button", { name: "Сохранить приключение" }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Все приключения", exact: true }).click();
  await page.getByRole("searchbox", { name: "Поиск приключений" }).fill(adventure.name);
  await expect(page.locator(".adventure-card")).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Архив приключений", exact: true }).check();
  await expect(page.getByRole("heading", { name: adventure.name, exact: true })).toBeVisible();
});

test("JSON импорт показывает ошибки и заменяет библиотеку сохраняя боевой снимок", async ({ page, request }) => {
  const adventure = await createAdventure(request, "Импорт");
  const map = await createMap(request, adventure.id, "Лес");
  await page.goto(`/adventures?adventure=${adventure.id}`);
  await page.getByRole("button", { name: "Герои и существа", exact: true }).click();
  await page.getByRole("button", { name: "Импорт JSON", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Импорт существ из JSON", exact: true });
  await dialog.getByLabel("JSON файлы").setInputFiles([
    { name: "Goblin.json", mimeType: "application/json", buffer: await readFile("jsonDocument/Goblin.json") },
    { name: "Kobold.json", mimeType: "application/json", buffer: await readFile("jsonDocument/Kobold.json") },
    { name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{}") },
  ]);
  await expect(dialog.getByRole("alert").filter({ hasText: /Не найдены/ })).toBeVisible();
  await expect(dialog.getByText(/HP 2к6/)).toBeVisible();
  await dialog.getByRole("button", { name: "Подтвердить импорт" }).click();
  await expect(dialog.getByText("Существа импортированы.")).toBeVisible();
  await page.keyboard.press("Escape");
  const entries = await (await request.get(`/api/adventures/${adventure.id}/library`)).json();
  const goblin = entries.find((entry: { name: string }) => entry.name.includes("Goblin"));
  const token = { ...libraryToken(goblin, 0), hp: 1, effects: [], visibleToPlayers: true };
  const scene = await (await request.get(`/api/maps/${map.id}/scene?adventureId=${adventure.id}`)).json();
  expect((await request.put(`/api/scenes/${scene.id}`, { data: { ...scene, tokens: [token] } })).ok()).toBe(true);
  await page.getByRole("button", { name: "Импорт JSON", exact: true }).click();
  await dialog.getByLabel("JSON файлы").setInputFiles({ name: "Goblin.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ name: goblin.name, system: { attributes: { hp: { max: 50, formula: "50" } } } })) });
  await expect(dialog.getByText("Найден дубликат")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Подтвердить импорт" })).toBeDisabled();
  await dialog.getByRole("combobox", { name: "Действие: Goblin.json" }).selectOption("replace");
  await dialog.getByRole("button", { name: "Подтвердить импорт" }).click();
  await expect(dialog.getByText("Существа импортированы.")).toBeVisible();
  const changed = await (await request.get(`/api/adventures/${adventure.id}/library`)).json();
  expect(changed.length).toBe(2); expect(changed.find((entry: { id: string }) => entry.id === goblin.id).hp).toBe(50);
  expect((await (await request.get(`/api/scenes/${scene.id}`)).json()).tokens[0].hp).toBe(1);
});

test("быстрый переход между картами хранит отдельные бои и отменяется при ошибке", async ({ page, request }) => {
  const adventure = await createAdventure(request, "Переходы");
  const forest = await createMap(request, adventure.id, "Лес"), tower = await createMap(request, adventure.id, "Башня");
  await request.post(`/api/adventures/${adventure.id}/library`, { data: heroData });
  await page.goto(battleUrl(adventure.id, forest.id));
  await page.getByRole("button", { name: "Добавить группу", exact: true }).click();
  await page.getByRole("button", { name: "Добавить группу", exact: true }).click();
  await expect(page.getByLabel("Очередь ходов").getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "Карты", exact: true }).click();
  await page.getByRole("button", { name: "Башня", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${tower.id}$`));
  await expect(page.getByLabel("Очередь ходов")).toHaveCount(0);
  await page.getByRole("button", { name: "Монстры", exact: true }).click();
  await page.getByRole("button", { name: "+ Круг", exact: true }).click();
  await page.getByRole("button", { name: "Карты", exact: true }).click();
  await page.getByRole("button", { name: "Лес", exact: true }).click();
  await expect(page.getByLabel("Очередь ходов").getByRole("button")).toHaveAttribute("title", "Лина · 15");
  await page.reload();
  await expect(page.getByLabel("Очередь ходов").getByRole("button")).toHaveAttribute("title", "Лина · 15");
  await page.getByRole("button", { name: "Монстры", exact: true }).click();
  await page.getByRole("button", { name: "+ Квадрат", exact: true }).click();
  await page.route("**/api/scenes/*", route => route.request().method() === "PUT" ? route.fulfill({ status: 503, json: { error: "QA: запись недоступна" } }) : route.continue());
  await page.getByRole("button", { name: "Карты", exact: true }).click();
  await page.getByRole("button", { name: "Башня", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "QA: запись недоступна" })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${forest.id}$`));
  await expect(page.getByLabel("Очередь ходов").getByRole("listitem")).toHaveCount(2);
});

test("резервная копия через настройки восстанавливает портрет JSON и бой", async ({ page, request }) => {
  const adventure = await createAdventure(request, "Архив");
  const map = await createMap(request, adventure.id, "Башня");
  const grid = { visible: true, size: 72, offsetX: 13, offsetY: -9, color: "#ffcc00", opacity: 0.4 };
  expect((await request.put(`/api/maps/${map.id}/grid`, { data: { adventureId: adventure.id, grid, version: 0 } })).ok()).toBe(true);
  const portrait = await (await request.post(`/api/adventures/${adventure.id}/portraits`, { multipart: { image: { name: "portrait.jpg", mimeType: "image/jpeg", buffer: await readFile("public/maps/battle.jpg") }, x: "0.5", y: "0.5", zoom: "2" } })).json();
  const hero = await (await request.post(`/api/adventures/${adventure.id}/library`, { data: { ...heroData, image: portrait.image } })).json();
  const source = JSON.parse(await readFile("jsonDocument/Goblin.json", "utf8"));
  await request.post(`/api/adventures/${adventure.id}/imports`, { data: { items: [{ fileName: "Goblin.json", source, mode: "copy" }] } });
  const scene = await (await request.get(`/api/maps/${map.id}/scene?adventureId=${adventure.id}`)).json();
  const token = { ...libraryToken(hero, 0), hp: 12, effects: [{ id: crypto.randomUUID(), name: "Метка", remainingRounds: 2 }], visibleToPlayers: true };
  expect((await request.put(`/api/scenes/${scene.id}`, { data: { ...scene, tokens: [token], round: 3, selectedTokenId: token.id, turnTokenId: token.id,
    journal: [{ id: crypto.randomUUID(), at: new Date().toISOString(), round: 3, type: "damage", text: "Лина: урон 12", tokenId: token.id }] } })).ok()).toBe(true);
  await page.goto(`/adventures?adventure=${adventure.id}`);
  await page.getByRole("button", { name: "Настройки приключения", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Настройки", exact: true });
  const downloaded = page.waitForEvent("download");
  await settings.getByRole("button", { name: "Скачать приключение", exact: true }).click();
  const archive = await readFile((await (await downloaded).path())!);
  const before = JSON.parse(gunzipSync(archive).toString("utf8"));
  await settings.getByLabel("Архив приключения", { exact: true }).setInputFiles({ name: "backup.dnd.json.gz", mimeType: "application/gzip", buffer: archive });
  await settings.getByRole("button", { name: "Проверить архив", exact: true }).click();
  await expect(settings.getByText("Героев: 1 · существ: 1 · портретов: 1", { exact: true })).toBeVisible();
  await settings.getByRole("button", { name: "Восстановить как новое приключение", exact: true }).click();
  await expect(settings.getByText(/Создано приключение/)).toBeVisible();
  const copied = (await (await request.get("/api/adventures")).json()).find((item: { name: string }) => item.name === `${adventure.name} (копия)`);
  const restored = JSON.parse(gunzipSync(await (await request.get(`/api/adventures/${copied.id}/export`)).body()).toString("utf8"));
  expect(restored.maps[0].id).not.toBe(map.id);
  expect(restored.maps[0].grid).toEqual(grid);
  expect(restored.maps[0].images).toEqual(before.maps[0].images);
  expect(restored.portraits[0].base64).toBe(before.portraits[0].base64);
  expect(restored.library.find((entry: { data: { kind: string } }) => entry.data.kind === "monster").source).toEqual(source);
  const restoredHero = restored.library.find((entry: { data: { kind: string } }) => entry.data.kind === "hero");
  expect(restored.scenes[0].tokens[0].stats.sourceKey).toBe(`library:${restoredHero.id}`);
  expect(restored.scenes[0].tokens[0].image).toBe(restoredHero.data.image);
  expect(restored.scenes[0].journal[0].tokenId).toBe(restored.scenes[0].tokens[0].id);
  await page.keyboard.press("Escape");
  await page.goto(battleUrl(copied.id, restored.maps[0].id));
  await expect(page.getByText("HP 12/24", { exact: true })).toBeVisible();
  await expect(page.getByText("Раунд 3", { exact: true })).toBeVisible();
  const bad = await request.post("/api/adventures/import", { multipart: { archive: { name: "bad.gz", mimeType: "application/gzip", buffer: Buffer.from("bad") }, confirm: "1" } });
  expect(bad.status()).toBe(400);
});
