import { expect, test } from "@playwright/test";

test("общая библиотека создаёт героя и добавляет независимую копию в приключение", async ({ page, request }) => {
  const name = `Лина ${Date.now()}`;
  const adventure = await (await request.post("/api/adventures", { data: { name: `Копия ${Date.now()}` } })).json();
  await page.goto("/library");
  await page.getByRole("button", { name: "Создать героя", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Редактор героя" });
  await editor.getByLabel("Имя", { exact: true }).fill(name);
  await editor.getByLabel("Исходный HP").fill("24");
  await editor.getByLabel("Файл портрета").setInputFiles("public/maps/battle.jpg");
  await editor.getByRole("button", { name: "Применить портрет" }).click();
  await expect(editor.getByRole("button", { name: "Убрать портрет" })).toBeVisible();
  await editor.getByRole("button", { name: "Сохранить запись" }).click();
  await page.getByRole("searchbox", { name: "Поиск по библиотеке" }).fill(name);
  const card = page.locator("article").filter({ has: page.getByRole("heading", { name, exact: true }) });
  await card.getByRole("button", { name: "В приключение →" }).click();
  const copy = page.getByRole("dialog", { name: "Добавить в приключение" });
  await copy.getByRole("combobox", { name: "Приключение" }).selectOption(adventure.id);
  await copy.getByRole("button", { name: "Добавить копии" }).click();
  await expect(copy).toHaveCount(0);
  await card.getByRole("button", { name: "Изменить", exact: true }).click();
  await editor.getByLabel("Исходный HP").fill("30");
  await editor.getByRole("button", { name: "Сохранить запись" }).click();
  const entries = await (await request.get(`/api/adventures/${adventure.id}/library`)).json();
  expect(entries[0].hp).toBe(24);
  await page.screenshot({ path: "test-results/shared-library.png", fullPage: true });
});
