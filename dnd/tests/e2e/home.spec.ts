import { expect, test } from "@playwright/test";

test("каркас карты открывается", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Карта боя D&D" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Область карты" })).toBeVisible();
  expect(errors).toEqual([]);
});
