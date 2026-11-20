import { expect, test } from "@playwright/test";

test("каркас карты открывается", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Карта боя D&D" })).toBeVisible();
  await expect(page.getByLabel("Поле боя")).toBeVisible();
  await page.getByRole("button", { name: "+ Герой" }).click();
  await expect(page.getByRole("button", { name: /Герой [a-f0-9]/ })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "+ Квадрат" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: /Квадрат [a-f0-9]/ }).click();
  await page.getByRole("button", { name: "Удалить токен" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "Закончить ход" }).click();
  await page.getByRole("button", { name: /\+ Гоблин/ }).click();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await page.screenshot({ path: "test-results/battle-map.png", fullPage: true });
  expect(errors).toEqual([]);
});
