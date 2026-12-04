import { expect, test, type APIRequestContext } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { libraryToken } from "../../src/features/battle/domain/library";
import { DEFAULT_GRID } from "../../src/features/battle/domain/grid";

async function setup(request: APIRequestContext) {
  const adventure = await (await request.post("/api/adventures", { data: { name: `Сетка QA ${Date.now()}` } })).json();
  const maps = [];
  for (const name of ["Тракт", "Башня"]) maps.push(await (await request.post("/api/maps", { multipart: { name, adventureId: adventure.id, image: { name: "map.jpg", mimeType: "image/jpeg", buffer: await readFile("public/maps/battle.jpg") } } })).json());
  const hero = await (await request.post(`/api/adventures/${adventure.id}/library`, { data: { kind: "hero", name: "Лина", hp: 24, initiative: 15, armorClass: 16, resistances: [], color: "#22c55e" } })).json();
  const scene = await (await request.get(`/api/maps/${maps[0].id}/scene?adventureId=${adventure.id}`)).json();
  const token = { ...libraryToken(hero, 0), x: 500, y: 300, effects: [], visibleToPlayers: true };
  expect((await request.put(`/api/scenes/${scene.id}`, { data: { ...scene, tokens: [token] } })).ok()).toBe(true);
  return { adventure, maps, token };
}
const href = (adventureId: string, mapId: string) => `/adventures/${adventureId}/maps/${mapId}`;

test("сетка двигается отдельно от карты и жетонов и сохраняется только для своей карты", async ({ page, request }) => {
  const { adventure, maps } = await setup(request);
  await page.goto(href(adventure.id, maps[0].id));
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Настройки", exact: true });
  await settings.getByRole("button", { name: "Сетка", exact: true }).click();
  await settings.getByRole("button", { name: "Настроить на карте", exact: true }).click();
  const editor = page.getByRole("region", { name: "Настройка сетки", exact: true });
  await expect(editor).toBeVisible(); await expect(settings).toHaveCount(0);
  const world = page.locator('[class*="world"]'), grid = page.locator('[class*="world"] > [class*="grid"]');
  const token = page.getByLabel("Поле боя").getByRole("button", { name: /^Лина /, includeHidden: true });
  await expect(world).toHaveAttribute("inert", "");
  const before = await token.evaluate(element => ({ left: (element as HTMLElement).style.left, top: (element as HTMLElement).style.top }));
  const camera = await world.getAttribute("style");
  await editor.getByRole("spinbutton", { name: "Размер клетки, px", exact: true }).fill("80");
  await editor.getByRole("slider", { name: "Прозрачность линий", exact: true }).fill("40");
  await editor.getByLabel("Цвет линий", { exact: true }).fill("#00ff88");
  const position = await grid.evaluate(element => ({ x: parseFloat((element as HTMLElement).style.backgroundPositionX), y: parseFloat((element as HTMLElement).style.backgroundPositionY) }));
  await page.mouse.move(450, 260); await page.mouse.down(); await page.mouse.move(481, 277, { steps: 6 }); await page.mouse.up();
  const moved = await grid.evaluate(element => ({ x: parseFloat((element as HTMLElement).style.backgroundPositionX), y: parseFloat((element as HTMLElement).style.backgroundPositionY) }));
  expect(moved.x - position.x).toBeCloseTo(31, 1); expect(moved.y - position.y).toBeCloseTo(17, 1);
  const offsetX = Number(await editor.getByRole("spinbutton", { name: "Сдвиг X, px", exact: true }).inputValue());
  const offsetY = Number(await editor.getByRole("spinbutton", { name: "Сдвиг Y, px", exact: true }).inputValue());
  await page.keyboard.press("ArrowRight"); await page.keyboard.press("Shift+ArrowDown");
  await expect(editor.getByRole("spinbutton", { name: "Сдвиг X, px", exact: true })).toHaveValue(String(offsetX + 1));
  await expect(editor.getByRole("spinbutton", { name: "Сдвиг Y, px", exact: true })).toHaveValue(String(offsetY + 10));
  expect(await world.getAttribute("style")).toBe(camera);
  expect(await token.evaluate(element => ({ left: (element as HTMLElement).style.left, top: (element as HTMLElement).style.top }))).toEqual(before);
  await page.getByLabel("Перетаскивание сетки").hover({ position: { x: 600, y: 300 } });
  await page.keyboard.down("z"); await page.mouse.wheel(0, -120); await page.keyboard.up("z");
  await expect(world).toHaveAttribute("style", /scale\(1\.1\)/);
  await page.screenshot({ path: "test-results/grid-calibration.png" });
  await editor.getByRole("button", { name: "Сохранить сетку", exact: true }).click();
  await expect(editor).toHaveCount(0);
  const stored = await (await request.get(`/api/maps?adventureId=${adventure.id}`)).json();
  expect(stored[0].grid).toMatchObject({ size: 80, color: "#00ff88", opacity: 0.4 }); expect(stored[1].grid).toBeUndefined();
  await page.reload(); await expect(grid).toHaveCSS("opacity", "0.4");
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  await settings.getByRole("checkbox", { name: "Показывать сетку", exact: true }).uncheck();
  await expect(settings.getByRole("checkbox", { name: "Показывать сетку", exact: true })).toBeEnabled();
  await page.keyboard.press("Escape"); await expect(grid).toHaveCount(0);
  await page.reload(); await expect(page.getByRole("button", { name: "Герои", exact: true })).toBeVisible(); await expect(grid).toHaveCount(0);
  await page.goto(href(adventure.id, maps[1].id)); await expect(grid).toBeVisible();
});

test("ошибка сохранения оставляет настройку открытой а отмена и сброс работают", async ({ page, request }) => {
  const { adventure, maps } = await setup(request);
  const original = { ...DEFAULT_GRID, size: 70, offsetX: 12, offsetY: 8, opacity: 0.25 };
  expect((await request.put(`/api/maps/${maps[0].id}/grid`, { data: { adventureId: adventure.id, grid: original, version: 0 } })).ok()).toBe(true);
  await page.goto(`${href(adventure.id, maps[0].id)}?grid=1`);
  const editor = page.getByRole("region", { name: "Настройка сетки", exact: true });
  await editor.getByRole("spinbutton", { name: "Размер клетки, px", exact: true }).fill("90");
  await page.route("**/api/maps/*/grid", route => route.fulfill({ status: 503, json: { error: "QA: сетка не сохранена" } }));
  await editor.getByRole("button", { name: "Сохранить сетку", exact: true }).click();
  await expect(editor.getByRole("alert")).toHaveText("QA: сетка не сохранена");
  await expect(editor.getByRole("spinbutton", { name: "Размер клетки, px", exact: true })).toHaveValue("90");
  await editor.getByRole("button", { name: "Отмена", exact: true }).click();
  await expect(editor).toHaveCount(0); await expect(page).not.toHaveURL(/grid=1/);
  expect((await (await request.get(`/api/maps?adventureId=${adventure.id}`)).json())[0].grid).toEqual(original);
  await page.unroute("**/api/maps/*/grid");
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Настройки", exact: true });
  await settings.getByRole("button", { name: "Сетка", exact: true }).click(); await settings.getByRole("button", { name: "Настроить на карте", exact: true }).click();
  await editor.getByRole("button", { name: "Сбросить настройки", exact: true }).click();
  await editor.getByRole("button", { name: "Сохранить сетку", exact: true }).click(); await expect(editor).toHaveCount(0);
  expect((await (await request.get(`/api/maps?adventureId=${adventure.id}`)).json())[0]).toMatchObject({ grid: DEFAULT_GRID, gridVersion: 2 });
});

test("настройка открывается из подготовки и прокручивается на телефоне", async ({ page, request }) => {
  const { adventure, maps } = await setup(request);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/adventures?adventure=${adventure.id}`);
  await page.getByRole("button", { name: "Настройки карты: Тракт", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Настройки", exact: true });
  await settings.getByRole("button", { name: "Сетка", exact: true }).click(); await settings.getByRole("link", { name: "Настроить на карте", exact: true }).click();
  const editor = page.getByRole("region", { name: "Настройка сетки", exact: true });
  await expect(editor).toBeVisible(); await expect(settings).toHaveCount(0);
  expect(await editor.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await expect(editor.getByRole("button", { name: "Сохранить сетку", exact: true })).toBeVisible();
  await page.mouse.move(150, 150); await page.mouse.down(); await page.mouse.move(180, 170, { steps: 5 }); await page.mouse.up();
  await editor.locator(".grid-editor-fields").hover({ position: { x: 10, y: 15 } }); await page.mouse.wheel(0, 600);
  await expect.poll(() => editor.locator(".grid-editor-fields").evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  await page.screenshot({ path: "test-results/grid-calibration-mobile.png" });
  await editor.getByRole("button", { name: "Сохранить сетку", exact: true }).click(); await expect(editor).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`${maps[0].id}$`));
});

test("выход назад сохраняет несохранённую сетку", async ({ page, request }) => {
  const { adventure, maps } = await setup(request);
  await page.goto(`/adventures?adventure=${adventure.id}`);
  await page.locator(".map-card").filter({ has: page.getByRole("heading", { name: "Тракт", exact: true }) }).getByRole("link", { name: "Открыть сцену →" }).click();
  await expect(page).toHaveURL(new RegExp(maps[0].id));
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Настройки", exact: true });
  await settings.getByRole("button", { name: "Сетка", exact: true }).click(); await settings.getByRole("button", { name: "Настроить на карте", exact: true }).click();
  await page.getByRole("region", { name: "Настройка сетки", exact: true }).getByRole("spinbutton", { name: "Размер клетки, px", exact: true }).fill("96");
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(new RegExp(`/adventures\\?adventure=${adventure.id}$`));
  await expect(page.getByRole("heading", { name: adventure.name, exact: true })).toBeVisible();
  expect((await (await request.get(`/api/maps?adventureId=${adventure.id}`)).json())[0].grid.size).toBe(96);
});
