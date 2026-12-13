import { expect, skipIntro, test } from "./LocalApp.js";

async function onboard(page, name = "Sam") {
  await page.goto("/");
  await skipIntro(page);
  await page.getByRole("textbox", { name: "Display name" }).fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Let’s go" }).click();
}

const fileData = (page) =>
  page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File(["hello"], "note.txt", { type: "text/plain" }));
    return data;
  });

test("dropping a file on home opens Send with it selected", async ({
  page,
}) => {
  await onboard(page);
  const dataTransfer = await fileData(page);
  await page.dispatchEvent("body", "dragenter", { dataTransfer });
  await expect(page.locator(".drop-zone")).toContainText("Drop to send");
  await page.dispatchEvent("body", "drop", { dataTransfer });
  await expect(page.getByRole("heading", { name: "Send" })).toBeVisible();
  await expect(page.getByText("1 selected")).toBeVisible();
  await expect(page.locator(".drop-zone")).toBeHidden();
});

test("a call refuses dropped files", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "Call" }).click();
  const dataTransfer = await fileData(page);
  await page.dispatchEvent("body", "dragenter", { dataTransfer });
  await expect(page.locator(".drop-zone")).toContainText(
    "Calls don’t carry files.",
  );
});
