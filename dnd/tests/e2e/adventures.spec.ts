import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("приключение создаётся, переименовывается и архивируется", async ({ page }) => {
  await page.goto("/");
  const section = page.getByRole("region", { name: "Приключения", exact: true });
  await expect(section.getByRole("combobox", { name: "Приключение", exact: true })).toContainText("Первое приключение");
  await section.getByText("Управление приключениями", { exact: true }).click();
  const name = `QA ${Date.now()}`;
  await section.getByLabel("Название приключения", { exact: true }).fill(name);
  await section.getByRole("button", { name: "Создать приключение", exact: true }).click();
  await expect(section.getByRole("combobox", { name: "Приключение", exact: true })).toContainText(name);
  await section.getByRole("combobox", { name: "Приключение", exact: true }).selectOption({ label: name });
  await section.getByLabel("Название приключения", { exact: true }).fill(`${name} новое`);
  await section.getByRole("button", { name: "Переименовать текущее", exact: true }).click();
  await expect(section.getByRole("combobox", { name: "Приключение", exact: true })).toContainText(`${name} новое`);
  await section.getByRole("button", { name: "Архивировать приключение", exact: true }).click();
  await expect(section.getByRole("button", { name: "Вернуть из архива", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/adventures.png", fullPage: true });
});

test("JSON импорт показывает ошибки и обрабатывает дубликаты без изменения жетонов", async ({ page, request }) => {
  const adventure = await (await request.post("/api/adventures", { data: { name: `JSON QA ${Date.now()}` } })).json();
  await page.goto("/");
  await page.getByRole("combobox", { name: "Приключение", exact: true }).selectOption(adventure.id);
  const library = page.getByRole("region", { name: "Герои приключения", exact: true });
  await library.getByText(/^Существа приключения/).click();
  await library.getByText("Импорт существ из JSON", { exact: true }).click();
  await library.getByLabel("JSON файлы").setInputFiles([
    { name: "Goblin.json", mimeType: "application/json", buffer: await readFile("jsonDocument/Goblin.json") },
    { name: "Kobold.json", mimeType: "application/json", buffer: await readFile("jsonDocument/Kobold.json") },
    { name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{}") },
  ]);
  await expect(library.getByRole("alert").filter({ hasText: /Не найдены/ })).toBeVisible();
  await expect(library.getByText(/HP 2к6/)).toBeVisible();
  await library.getByText("Goblin.json", { exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/json-preview.png", fullPage: true });
  await library.getByRole("button", { name: "Подтвердить импорт" }).click();
  await library.getByRole("button", { name: "+ Гоблин [Goblin]", exact: true }).click();
  const token = page.getByLabel("Поле боя").getByRole("button", { name: /^Гоблин/ });
  const original = await token.getAttribute("aria-label");
  await library.getByLabel("JSON файлы").setInputFiles("jsonDocument/Goblin.json");
  await expect(library.getByText("Найден дубликат")).toBeVisible();
  await expect(library.getByRole("button", { name: "Подтвердить импорт" })).toBeDisabled();
  await library.getByRole("combobox", { name: "Действие: Goblin.json" }).selectOption("replace");
  await library.getByRole("button", { name: "Подтвердить импорт" }).click();
  await expect(library.getByText("Существа импортированы.")).toBeVisible();
  expect((await (await request.get(`/api/adventures/${adventure.id}/library`)).json()).length).toBe(2);
  await expect(token).toHaveAttribute("aria-label", original!);
});

test("портрет кадрируется и появляется в библиотеке и на жетоне", async ({ page, request }) => {
  const adventure = await (await request.post("/api/adventures", { data: { name: `Портрет QA ${Date.now()}` } })).json();
  await page.goto("/");
  await page.getByRole("combobox", { name: "Приключение", exact: true }).selectOption(adventure.id);
  const heroes = page.getByRole("region", { name: "Герои приключения", exact: true });
  await heroes.getByRole("button", { name: "Создать героя", exact: true }).click();
  await heroes.getByLabel("Имя героя").fill("Рин");
  await heroes.getByLabel("Файл портрета").setInputFiles("public/maps/battle.jpg");
  await heroes.getByLabel("Масштаб портрета").fill("2");
  await heroes.getByLabel("Положение по горизонтали").fill("0.2");
  await heroes.getByRole("img", { name: "Предпросмотр портрета" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/portrait-editor.png", fullPage: true });
  await heroes.getByRole("button", { name: "Применить портрет" }).click();
  await expect(heroes.getByRole("button", { name: "Убрать портрет" })).toBeVisible();
  await heroes.getByRole("button", { name: "Сохранить героя" }).click();
  await heroes.getByRole("button", { name: "+ Рин", exact: true }).click();
  const token = page.getByLabel("Поле боя").getByRole("button", { name: /^Рин / });
  await expect(token).toHaveCSS("background-image", /\/api\/portraits\//);
  await expect(page.getByLabel("Очередь ходов").getByRole("button")).toHaveCSS("background-image", /\/api\/portraits\//);
  const entries = await (await request.get(`/api/adventures/${adventure.id}/library`)).json();
  const portrait = await request.get(entries[0].image);
  expect(portrait.headers()["content-type"]).toBe("image/webp");
  expect(portrait.ok()).toBe(true);
});

test("герой редактируется отдельно от боя и группа не дублируется", async ({ page, request }) => {
  const adventure = await (await request.post("/api/adventures", { data: { name: `Герои QA ${Date.now()}` } })).json();
  await page.goto("/");
  await page.getByRole("combobox", { name: "Приключение", exact: true }).selectOption(adventure.id);
  const heroes = page.getByRole("region", { name: "Герои приключения", exact: true });
  await heroes.getByRole("button", { name: "Создать героя", exact: true }).click();
  await heroes.getByLabel("Имя героя").fill("Лина");
  await heroes.getByLabel("Исходный HP").fill("24");
  await heroes.getByRole("button", { name: "Сохранить героя" }).click();
  await heroes.getByRole("button", { name: "Добавить группу", exact: true }).click();
  await expect(page.getByLabel("Очередь ходов").getByRole("listitem")).toHaveCount(1);
  await heroes.getByRole("button", { name: "Добавить группу", exact: true }).click();
  await expect(page.getByLabel("Очередь ходов").getByRole("listitem")).toHaveCount(1);
  await heroes.getByRole("button", { name: "Изменить: Лина", exact: true }).click();
  await heroes.getByLabel("Исходный HP").fill("30");
  await heroes.getByRole("button", { name: "Сохранить героя" }).click();
  await page.getByLabel("Очередь ходов").getByRole("button").click();
  await expect(page.getByText("HP 24/24", { exact: true })).toBeVisible();
  const entries = await (await request.get(`/api/adventures/${adventure.id}/library`)).json();
  expect(entries[0].hp).toBe(30);
  await page.screenshot({ path: "test-results/hero-library.png", fullPage: true });
});

test("переключение карт сохраняет разные бои и останавливается при ошибке", async ({ page, request }) => {
  const adventure = await (await request.post("/api/adventures", { data: { name: `Бои QA ${Date.now()}` } })).json();
  const image = await readFile("public/maps/battle.jpg");
  const maps = [];
  for (const name of ["Лес", "Пещера"]) maps.push(await (await request.post("/api/maps", { multipart: { name, adventureId: adventure.id, image: { name: "map.jpg", mimeType: "image/jpeg", buffer: image } } })).json());
  await page.goto("/");
  await page.getByRole("combobox", { name: "Приключение", exact: true }).selectOption(adventure.id);
  const section = page.getByRole("region", { name: "Карты", exact: true });
  await section.locator("summary").first().click();
  await page.getByRole("button", { name: "+ Герой", exact: true }).click();
  await section.getByRole("button", { name: "Пещера", exact: true }).click();
  await expect(page.getByLabel("Очередь ходов")).toHaveCount(0);
  await page.getByRole("button", { name: "+ Круг", exact: true }).click();
  await section.getByRole("button", { name: "Лес", exact: true }).click();
  await expect(page.getByLabel("Очередь ходов").getByRole("button")).toHaveAttribute("title", "Герой · 10");
  await page.reload();
  await expect(page.getByLabel("Очередь ходов").getByRole("button")).toHaveAttribute("title", "Герой · 10");
  await section.locator("summary").first().click();
  await page.route("**/api/scenes/*", async route => route.request().method() === "PUT" ? route.fulfill({ status: 503, json: { error: "Тестовая ошибка сохранения" } }) : route.continue());
  await section.getByRole("button", { name: "Пещера", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Тестовая ошибка сохранения" })).toBeVisible();
  await expect(page.getByLabel("Очередь ходов").getByRole("button")).toHaveAttribute("title", "Герой · 10");
  const wrong = await request.get(`/api/maps/${maps[0].id}/scene?adventureId=33333333-3333-4333-8333-333333333333`);
  expect(wrong.status()).toBe(404);
});

test("карты принадлежат приключению и имеют редактируемое название и архив", async ({ page, request }) => {
  const created = await request.post("/api/adventures", { data: { name: `Карты QA ${Date.now()}` } });
  const adventure = await created.json();
  expect(created.ok()).toBe(true);
  await page.goto("/");
  await page.getByRole("combobox", { name: "Приключение", exact: true }).selectOption(adventure.id);
  const maps = page.getByRole("region", { name: "Карты", exact: true });
  await maps.locator("summary").first().click();
  await expect(maps.getByText("Добавьте первую карту приключения.")).toBeVisible();
  await maps.getByText("Добавить карту", { exact: true }).click();
  await maps.getByLabel("Название новой карты").fill("Лес");
  await maps.getByLabel("Изображение", { exact: true }).setInputFiles("public/maps/battle.jpg");
  await maps.getByRole("button", { name: "Загрузить карту" }).click();
  const card = maps.locator("article").filter({ hasText: "Лес" });
  await expect(card).toBeVisible();
  await card.getByText("Настройки карты").click();
  await card.getByRole("button", { name: "Название", exact: true }).click();
  await card.getByLabel("Новое название").fill("Тёмный лес");
  await card.getByRole("button", { name: "Сохранить название" }).click();
  await expect(maps.getByRole("button", { name: "Тёмный лес", exact: true })).toBeVisible();
  await card.getByRole("button", { name: "В архив", exact: true }).click();
  await expect(maps.locator("article")).toHaveCount(0);
  await maps.getByLabel("Архив карт", { exact: true }).check();
  await expect(maps.getByRole("button", { name: "Тёмный лес", exact: true })).toBeVisible();
  const otherMaps = await request.get("/api/maps?adventureId=33333333-3333-4333-8333-333333333333");
  expect((await otherMaps.json()).some((map: { name: string }) => map.name === "Тёмный лес")).toBe(false);
  await page.screenshot({ path: "test-results/map-library.png", fullPage: true });
});
