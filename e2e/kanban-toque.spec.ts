import { expect, expectUi, test } from "./fixtures";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

// O card arrastado passa para o <body>; sem o repasse do toque ele parava no lugar e o arraste não terminava.
test("Kanban no celular: segurar e arrastar o card com o dedo muda a etapa", async ({ page, ui, pageErrors }) => {
  await page.goto("/pipeline");
  const card = page.locator("[data-rfd-draggable-id]").first();
  await expect(card).toBeVisible();
  const id = await card.getAttribute("data-rfd-draggable-id");
  const mesmo = page.locator(`[data-rfd-draggable-id="${id}"]`);
  const colunas = page.locator("[data-rfd-droppable-id]");
  await expect(colunas.nth(0).locator(mesmo)).toHaveCount(1);

  const box = (await card.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const toque = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });

  let x = box.x + box.width / 2;
  const y = box.y + 24;
  await toque("touchStart", x, y);
  await expect.poll(() => mesmo.evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
  while (x < 372) {
    x = Math.min(372, x + 14);
    await toque("touchMove", x, y + 30);
    await page.waitForTimeout(30);
  }
  await toque("touchEnd");

  await expect(colunas.nth(1).locator(mesmo)).toHaveCount(1);
  await expect.poll(() => mesmo.evaluate((el) => getComputedStyle(el).position)).not.toBe("fixed");
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});
