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
