import { expect, test } from "@playwright/test";

test("the built shell and health endpoint share an origin", async ({
  page,
}) => {
  const response = await page.goto("/");
  expect(response.status()).toBe(200);
  await expect(page).toHaveTitle("Bloop");
  await expect(
    page.getByRole("heading", { name: "Bloop", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByText("Sharing is currently unavailable.", { exact: false }),
  ).toBeVisible();
  await expect(page.locator("figure img")).toHaveJSProperty("complete", true);
  expect(
    await page.locator("figure img").evaluate((image) => image.naturalWidth),
  ).toBeGreaterThan(0);

  const health = await page.request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: "ok" });
});
