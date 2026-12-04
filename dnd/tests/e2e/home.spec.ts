import { expect, test, type Page } from "@playwright/test";
import { getMonsters } from "../../src/features/battle/repository/monsters";
const battleUrl = "/adventures/33333333-3333-4333-8333-333333333333/maps/11111111-1111-4111-8111-111111111111";
async function goBattle(page: Page) { await page.goto(battleUrl); await page.getByRole("button", { name: "Монстры", exact: true }).click(); }
async function addQuickHero(page: Page) { await page.getByRole("button", { name: "Герои", exact: true }).click(); await page.getByText("Быстрый жетон", { exact: true }).click(); await page.getByRole("button", { name: "+ Герой", exact: true }).click(); await page.getByRole("button", { name: "Монстры", exact: true }).click(); }

test.beforeEach(async ({ page }) => {
  const adventureId = "33333333-3333-4333-8333-333333333333", mapId = "11111111-1111-4111-8111-111111111111";
  let scene: Record<string, unknown> = { id: "22222222-2222-4222-8222-222222222222", mapId, name: "Гринест", round: 1, version: 0, tokens: [], selectedTokenId: null, turnTokenId: null,
    viewport: { scale: 1, offsetX: 0, offsetY: 0 }, journal: [], updatedAt: "2026-01-01T00:00:00.000Z" };
  await page.route("**/api/adventures", route => route.fulfill({ json: [{ id: adventureId, name: "Первое приключение", archived: false, createdAt: "2026-01-01T00:00:00.000Z" }] }));
  const entries = (await getMonsters()).map((monster, index) => ({ id: `44444444-4444-4444-8444-${String(index + 1).padStart(12, "0")}`, adventureId, createdAt: "2026-01-01T00:00:00.000Z", kind: "monster", name: monster.name, hp: monster.hp, hpFormula: monster.hpFormula, initiative: monster.initiativeModifier, armorClass: monster.armorClass, resistances: monster.resistances, image: monster.image, color: "#ef4444" }));
  await page.route("**/api/adventures/*/library", route => route.fulfill({ json: entries }));
  await page.route("**/api/maps?*", route => route.fulfill({ json: [{ id: mapId, adventureId, name: "Гринест", width: 2064, height: 1538, archived: false, sortOrder: 0, createdAt: "2026-01-01T00:00:00.000Z" }] }));
  await page.route(`**/api/maps/${mapId}/scene?*`, route => route.fulfill({ json: scene }));
  await page.route("**/api/scenes/*", async route => {
    if (route.request().method() === "PUT") scene = { ...route.request().postDataJSON(), version: Number(scene.version) + 1 };
    await route.fulfill({ json: scene });
  });
});

test("ошибка загрузки базы оставляет понятное сообщение и доступную карту", async ({ page }) => {
  await page.route("**/api/adventures", route => route.fulfill({ status: 503, json: { error: "Недоступна база" } }));
  await goBattle(page);
  await expect(page.getByRole("alert").filter({ hasText: "Сцена недоступна" })).toBeVisible();
  await expect(page.getByLabel("Поле боя")).toBeVisible();
  await page.getByRole("button", { name: "+ Круг", exact: true }).click();
  await expect(page.getByLabel("Очередь ходов").getByRole("listitem")).toHaveCount(1);
});

test("одно кольцо показывает HP и сохраняет индивидуальный цвет жетона", async ({ page }) => {
  const firstId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", secondId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const base = { kind: "monster", x: 540, y: 400, hp: 10, maxHp: 10, initiative: 10, color: "#ef4444", image: "/monster-fallback.svg", createdAt: 1,
    effects: [], stats: { armorClass: 12, resistances: [] }, visibleToPlayers: true };
  await page.route("**/api/maps/11111111-1111-4111-8111-111111111111/scene?*", route => route.fulfill({ json: {
    id: "22222222-2222-4222-8222-222222222222", mapId: "11111111-1111-4111-8111-111111111111", name: "Гринест", round: 1, version: 0,
    tokens: [{ ...base, id: firstId, label: "Гоблин" }, { ...base, id: secondId, label: "Кобольд", x: 610, createdAt: 2 }],
    selectedTokenId: null, turnTokenId: null, viewport: { scale: 1, offsetX: 0, offsetY: 0 }, journal: [], updatedAt: "2026-01-01T00:00:00.000Z",
  } }));
  await goBattle(page);
  const tokens = page.getByLabel("Поле боя").getByRole("button");
  await expect(tokens).toHaveCount(2);
  const colours = () => tokens.evaluateAll(elements => elements.map(element => (element as HTMLElement).style.getPropertyValue("--token-color")));
  expect(new Set(await colours()).size).toBe(2);
  await page.getByRole("complementary", { name: "Монстры", exact: true }).getByRole("button", { name: /Гоблин \[Goblin\]/ }).click();
  await expect(tokens).toHaveCount(3);
  expect(new Set(await colours()).size).toBe(3);
  await tokens.nth(2).click();
  await page.getByRole("button", { name: "Удалить токен" }).click();
  const first = page.getByLabel("Поле боя").getByRole("button", { name: /Гоблин aaaaaa/ });
  const before = await colours();
  await first.click();
  await page.getByRole("button", { name: "Нанести урон" }).click();
  await page.getByRole("spinbutton", { name: "Урон", exact: true }).fill("3");
  await page.getByRole("button", { name: "Применить", exact: true }).click();
  await page.getByRole("button", { name: "Закончить ход" }).click();
  expect(await colours()).toEqual(before);
  await expect(first).toHaveCSS("border-top-width", "0px");
  expect(await first.evaluate(element => getComputedStyle(element, "::before").inset)).toBe("-2px");
  expect(await first.evaluate(element => getComputedStyle(element, "::after").borderRadius)).toBe("0px");
  await expect(first.locator('[class*="turnMarker"]')).toBeVisible();
  await expect(first).toHaveAttribute("style", /--health-progress: 70%/);
  await page.getByLabel("Поле боя").hover({ position: { x: 560, y: 400 } });
  await page.keyboard.down("z");
  for (let index = 0; index < 14; index++) await page.mouse.wheel(0, -120);
  await page.keyboard.up("z");
  await page.screenshot({ path: "test-results/token-single-ring.png", clip: { x: 430, y: 300, width: 500, height: 280 } });
});

test("каркас карты открывается", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await goBattle(page);
  await expect(page.getByRole("heading", { name: "Карта боя D&D" })).toBeAttached();
  await expect(page.getByLabel("Поле боя")).toBeVisible();
  await addQuickHero(page);
  await expect(page.getByRole("button", { name: /Герой [a-f0-9]/ })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "+ Квадрат" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await page.getByLabel("Поле боя").hover({ position: { x: 500, y: 200 } });
  await page.keyboard.down("z");
  await page.mouse.wheel(0, -120);
  await expect(page.locator("[class*='world']")).toHaveAttribute("style", /scale\(1\.1\)/);
  await page.keyboard.up("z");
  await page.mouse.wheel(0, -120);
  await expect(page.locator("[class*='world']")).toHaveAttribute("style", /scale\(1\.1\)/);
  await page.keyboard.down("Space");
  await page.mouse.move(400, 400);
  await page.mouse.down();
  await page.mouse.move(440, 420);
  await page.mouse.up();
  await page.keyboard.up("Space");
  await page.keyboard.press("0");
  await expect(page.locator("[class*='world']")).toHaveAttribute("style", /scale\(1\)/);
  await page.getByRole("button", { name: /Квадрат [a-f0-9]/ }).click();
  await page.getByRole("button", { name: "Удалить токен" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "Закончить ход" }).click();
  await expect(page.getByRole("button", { name: /Герой, инициатива/ })).toHaveAttribute("data-active", "true");
  await expect(page.getByLabel("Поле боя").getByRole("button", { name: /Герой.*текущий ход/ })).toHaveClass(/currentTurn/);
  await expect(page.getByText("Раунд 1")).toBeVisible();
  await page.getByRole("button", { name: /Гоблин \[Goblin\]/ }).click();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByRole("button", { name: /Гоблин \[Goblin\]/ }).locator('span[aria-hidden="true"]').first()).toHaveCSS("background-image", /goblin\.webp/);
  await expect(page.getByLabel("Очередь ходов").getByRole("button").last()).toBeEmpty();
  await page.getByRole("button", { name: /Гоблин \[Goblin\], инициатива/ }).click();
  await expect(page.getByText("Выбран: Гоблин [Goblin]")).toBeVisible();
  const mapWidth = await page.getByLabel("Поле боя").evaluate(element => element.getBoundingClientRect().width);
  await page.getByRole("button", { name: "Монстры", exact: true }).click();
  await page.getByRole("button", { name: "Скрыть панель боя" }).click();
  expect(await page.getByLabel("Поле боя").evaluate(element => element.getBoundingClientRect().width)).toBe(mapWidth);
  await page.getByRole("button", { name: "Монстры", exact: true }).click();
  await page.getByRole("button", { name: "Показать панель боя" }).click();
  await page.screenshot({ path: "test-results/battle-map.png", fullPage: true });
  expect(errors).toEqual([]);
});

test("жетон двигается отдельно от камеры при pan", async ({ page }) => {
  await goBattle(page);
  await addQuickHero(page);
  const token = page.getByRole("button", { name: /Герой [a-f0-9]/ });
  const before = await token.evaluate(element => ({ left: (element as HTMLElement).style.left, top: (element as HTMLElement).style.top }));
  const box = await token.boundingBox();
  if (!box) throw new Error("Жетон не отображается");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 40, { steps: 5 });
  await page.mouse.up();
  const after = await token.evaluate(element => ({ left: (element as HTMLElement).style.left, top: (element as HTMLElement).style.top }));
  expect(after).not.toEqual(before);
  const world = page.locator("[class*='world']");
  const originalTransform = await world.evaluate(element => (element as HTMLElement).style.transform);
  await page.keyboard.down("Space");
  await page.mouse.move(500, 400);
  await page.mouse.down();
  await page.mouse.move(550, 430, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up("Space");
  expect(await world.evaluate(element => (element as HTMLElement).style.transform)).not.toBe(originalTransform);
  expect(await token.evaluate(element => (element as HTMLElement).style.left)).toBe(after.left);
});

test("нулевой HP оставляет жетон на карте и исключает из инициативы", async ({ page }) => {
  await goBattle(page);
  await page.getByRole("button", { name: "+ Квадрат" }).click();
  await page.getByRole("button", { name: "+ Ромб" }).click();
  await page.getByRole("button", { name: /Квадрат [a-f0-9]/ }).click();
  await page.getByRole("button", { name: "Нанести урон" }).click();
  await page.getByRole("spinbutton", { name: "Урон" }).focus();
  await page.keyboard.down("z");
  await page.getByLabel("Поле боя").hover({ position: { x: 500, y: 200 } });
  await page.mouse.wheel(0, -120);
  await expect(page.locator("[class*='world']")).toHaveAttribute("style", /scale\(1\)/);
  await page.keyboard.up("z");
  await page.getByRole("spinbutton", { name: "Урон" }).fill("10");
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /Квадрат [a-f0-9]/ })).toBeVisible();
  await expect(page.getByText("HP 0/10")).toBeVisible();
  await expect(page.getByRole("button", { name: /Ромб [a-f0-9]/ })).toBeVisible();
  await page.getByRole("button", { name: "Вылечить" }).click();
  await page.getByRole("spinbutton", { name: "Лечение" }).fill("4");
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(2);
});

test("длинная очередь прокручивается к текущему жетону", async ({ page }) => {
  await goBattle(page);
  for (let index = 0; index < 18; index++) await page.getByRole("button", { name: "+ Круг" }).click();
  const rail = page.getByLabel("Очередь ходов");
  await expect(rail.getByRole("listitem")).toHaveCount(18);
  await expect(rail.getByRole("button").first()).toHaveAttribute("title", "Круг #1 · 10");
  await expect(rail.getByRole("button").last()).toHaveAttribute("title", "Круг #18 · 10");
  for (let index = 0; index < 18; index++) await page.getByRole("button", { name: "Закончить ход" }).click();
  await expect.poll(async () => rail.evaluate(element => {
    const active = element.querySelector<HTMLElement>('[data-active="true"]');
    if (!active) return false;
    const outer = element.getBoundingClientRect();
    const inner = active.getBoundingClientRect();
    return element.scrollLeft > 0 && inner.left >= outer.left && inner.right <= outer.right;
  })).toBe(true);
});

test("узкий экран сохраняет карту и открывает панели по очереди", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(battleUrl);
  const map = page.getByLabel("Поле боя");
  await expect(page.getByRole("button", { name: "Монстры", exact: true })).toBeVisible();
  expect(await map.evaluate(element => element.getBoundingClientRect().width)).toBe(390);
  await expect(page.getByRole("complementary", { name: "Монстры", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Монстры", exact: true }).click();
  await page.getByRole("button", { name: "+ Круг", exact: true }).click();
  await expect(page.getByLabel("Очередь ходов").getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "Показать панель боя" }).click();
  await expect(page.getByRole("complementary", { name: "Монстры", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Закончить ход" }).click();
  await page.getByLabel("Очередь ходов").getByRole("button").click();
  await expect(page.getByText("Выбран: Круг")).toBeVisible();
  await page.screenshot({ path: "test-results/battle-map-mobile.png" });
});

test("монстр бросает HP и инициативу из JSON независимо от полей фигур", async ({ page }) => {
  await goBattle(page);
  await page.getByRole("spinbutton", { name: "Инициатива героя и фигур" }).fill("99");
  await page.getByRole("textbox", { name: "HP героя и фигур" }).fill("100");
  await page.getByRole("button", { name: /Кобольд \[Kobold\]/ }).click();
  const portrait = page.getByLabel("Очередь ходов").getByRole("button");
  const title = await portrait.getAttribute("title");
  expect(Number(title?.split(" · ").at(-1))).toBeGreaterThanOrEqual(3);
  expect(Number(title?.split(" · ").at(-1))).toBeLessThanOrEqual(22);
  await portrait.click();
  const hp = await page.getByText(/^HP \d+\/\d+$/).textContent();
  const hpValue = Number(hp?.match(/^HP (\d+)\//)?.[1]);
  expect(hpValue).toBeGreaterThanOrEqual(0);
  expect(hpValue).toBeLessThanOrEqual(10);
  await page.getByRole("button", { name: /Гоблин \[Goblin\]/ }).click();
  await page.getByLabel("Очередь ходов").getByRole("button", { name: /Гоблин/ }).click();
  const goblinHp = await page.getByText(/^HP \d+\/\d+$/).textContent();
  const goblinValue = Number(goblinHp?.match(/^HP (\d+)\//)?.[1]);
  expect(goblinValue).toBeGreaterThanOrEqual(2);
  expect(goblinValue).toBeLessThanOrEqual(12);
});

test("панель показывает защиту и позволяет вручную поправить HP и инициативу", async ({ page }) => {
  await goBattle(page);
  await page.getByRole("button", { name: /Охотничий дрейк \[Ambush Drake\]/ }).click();
  await page.getByLabel("Очередь ходов").getByRole("button").click();
  await expect(page.getByText("Защита: 13")).toBeVisible();
  await expect(page.getByText("Сопротивления: яд")).toBeVisible();
  await page.getByText("Изменить характеристики").click();
  await page.getByRole("spinbutton", { name: "Текущий HP" }).fill("5");
  await page.getByRole("spinbutton", { name: "Максимальный HP" }).fill("12");
  await page.getByRole("spinbutton", { name: "Инициатива", exact: true }).fill("25");
  await page.getByRole("button", { name: "Сохранить характеристики" }).click();
  await expect(page.getByText("HP 5/12")).toBeVisible();
  await expect(page.getByText("Инициатива 25")).toBeVisible();
});

test("статус отображает ручной счётчик на токене", async ({ page }) => {
  await goBattle(page);
  await addQuickHero(page);
  await page.getByLabel("Очередь ходов").getByRole("button").click();
  await page.getByText("Статусы (0)").click();
  await page.getByRole("textbox", { name: "Новый статус" }).fill("Ослеплён");
  await page.getByRole("spinbutton", { name: "Раундов осталось" }).fill("2");
  await page.getByRole("button", { name: "Добавить статус" }).click();
  const token = page.getByLabel("Поле боя").getByRole("button", { name: /статусы: Ослеплён/ });
  await expect(token.locator("[class*='statusBadges']")).toContainText("2");
  await page.screenshot({ path: "test-results/status-on-token.png" });
  await page.getByRole("button", { name: "Закончить ход" }).click();
  await expect(token.locator("[class*='statusBadges']")).toContainText("2");
  await page.getByRole("spinbutton", { name: "Раундов осталось" }).first().fill("1");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(token.locator("[class*='statusBadges']")).toContainText("1");
  await page.getByRole("button", { name: "Убрать Ослеплён" }).click();
  await expect(token).toHaveCount(0);
});

test("журнал открывается поверх карты и показывает действия боя", async ({ page }) => {
  await goBattle(page);
  await addQuickHero(page);
  await page.getByRole("button", { name: "Журнал" }).click();
  const dialog = page.getByRole("dialog", { name: "Журнал боя" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Добавлен: Герой");
  await page.screenshot({ path: "test-results/journal.png" });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("Поле боя")).toBeVisible();
});

test("конец раунда сохраняет бой и журнал для следующей загрузки", async ({ page }) => {
  const mapId = "11111111-1111-4111-8111-111111111111";
  const sceneId = "22222222-2222-4222-8222-222222222222";
  let saves = 0;
  let scene = { id: sceneId, mapId, name: "Гринест", round: 1, version: 0, tokens: [],
    selectedTokenId: null, turnTokenId: null, viewport: { scale: 1, offsetX: 0, offsetY: 0 },
    journal: [], updatedAt: "2026-01-01T00:00:00.000Z" } as Record<string, unknown>;
  await page.route(`**/api/scenes/${sceneId}`, async route => {
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      scene = { ...body, version: Number(scene.version) + 1, updatedAt: new Date().toISOString() };
      saves++;
    }
    await route.fulfill({ json: scene });
  });
  await page.route(`**/api/maps/${mapId}/scene?*`, route => route.fulfill({ json: scene }));
  await page.route("**/api/maps?*", route => route.fulfill({ json: [{ id: mapId, name: "Гринест", width: 1920, height: 1080,
    createdAt: "2026-01-01T00:00:00.000Z" }] }));
  await goBattle(page);
  await expect(page.getByRole("status", { name: "Сохранено" })).toBeVisible();
  await addQuickHero(page);
  await page.getByRole("button", { name: "Закончить ход" }).click();
  await page.getByRole("button", { name: "Закончить ход" }).click();
  await expect.poll(() => scene.round).toBe(2);
  await expect.poll(() => saves).toBe(1);
  await page.reload();
  await expect(page.getByText("Раунд 2")).toBeVisible();
  await expect(page.getByLabel("Очередь ходов").getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "Журнал" }).click();
  await expect(page.getByRole("dialog", { name: "Журнал боя" })).toContainText("Добавлен: Герой");
  await expect(page.getByRole("dialog", { name: "Журнал боя" })).toContainText("Раунд 2: ход Герой");
});
