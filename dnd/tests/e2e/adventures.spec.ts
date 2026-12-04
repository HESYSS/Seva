import { expect, test } from "@playwright/test";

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
