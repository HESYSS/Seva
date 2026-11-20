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
  await page.getByRole("button", { name: "Масштаб", exact: true }).click();
  await page.getByLabel("Поле боя").hover({ position: { x: 500, y: 200 } });
  await page.mouse.wheel(0, -120);
  await expect(page.getByText("110%", { exact: true })).toBeVisible();
  await page.keyboard.down("Space");
  await page.mouse.move(400, 400);
  await page.mouse.down();
  await page.mouse.move(440, 420);
  await page.mouse.up();
  await page.keyboard.up("Space");
  await page.getByRole("button", { name: "Сбросить масштаб" }).click();
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Квадрат [a-f0-9]/ }).click();
  await page.getByRole("button", { name: "Удалить токен" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "Закончить ход" }).click();
  await expect(page.getByRole("button", { name: /Герой, инициатива/ })).toHaveAttribute("data-active", "true");
  await page.getByRole("button", { name: /\+ Гоблин/ }).click();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: /Гоблин \[Goblin\], инициатива/ }).click();
  await expect(page.getByText("Выбран: Гоблин [Goblin]")).toBeVisible();
  const mapWidth = await page.getByLabel("Поле боя").evaluate(element => element.getBoundingClientRect().width);
  await page.getByRole("button", { name: "Скрыть библиотеку" }).click();
  await page.getByRole("button", { name: "Скрыть панель боя" }).click();
  expect(await page.getByLabel("Поле боя").evaluate(element => element.getBoundingClientRect().width)).toBe(mapWidth);
  await page.getByRole("button", { name: "Показать библиотеку" }).click();
  await page.getByRole("button", { name: "Показать панель боя" }).click();
  await page.screenshot({ path: "test-results/battle-map.png", fullPage: true });
  expect(errors).toEqual([]);
});

test("жетон двигается отдельно от камеры при pan", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "+ Герой" }).click();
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

test("смертельный урон удаляет выбранного врага, сохраняя другого", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "+ Квадрат" }).click();
  await page.getByRole("button", { name: "+ Ромб" }).click();
  await page.getByRole("button", { name: /Квадрат [a-f0-9]/ }).click();
  await page.getByRole("spinbutton", { name: "Урон" }).fill("10");
  await page.getByRole("button", { name: "Нанести урон" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /Ромб [a-f0-9]/ })).toBeVisible();
});

test("длинная очередь прокручивается к текущему жетону", async ({ page }) => {
  await page.goto("/");
  for (let index = 0; index < 18; index++) await page.getByRole("button", { name: "+ Круг" }).click();
  const rail = page.getByLabel("Очередь ходов");
  await expect(rail.getByRole("listitem")).toHaveCount(18);
  for (let index = 0; index < 18; index++) await page.getByRole("button", { name: "Закончить ход" }).click();
  await expect.poll(async () => rail.evaluate(element => {
    const active = element.querySelector<HTMLElement>('[data-active="true"]');
    if (!active) return false;
    const outer = element.getBoundingClientRect();
    const inner = active.getBoundingClientRect();
    return element.scrollLeft > 0 && inner.left >= outer.left && inner.right <= outer.right;
  })).toBe(true);
});
