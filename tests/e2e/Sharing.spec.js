import { expect, test } from "@playwright/test";

async function onboard(page, name, url = "/") {
  await page.goto(url);
  await page.getByLabel("Display name").fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
}

test("scan the sender QR, gate file requests, and download and verify a saved copy", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  const guest = await browser.newPage({ acceptDownloads: true });
  try {
    await guest.addInitScript(() => {
      Object.defineProperty(window, "BarcodeDetector", { value: undefined });
    });
    await onboard(page, "Sender");
    await onboard(guest, "Recipient", page.url());
    await page.getByRole("button", { name: "Send" }).click();
    await page
      .locator(".share-selection input")
      .first()
      .setInputFiles([
        { name: "one.txt", mimeType: "text/plain", buffer: Buffer.from("one") },
        { name: "two.txt", mimeType: "text/plain", buffer: Buffer.from("two") },
      ]);
    await expect(page.getByText("2 selected")).toBeVisible();
    await page.getByLabel("Link expiry").selectOption("5m");
    await page.getByLabel("Password (optional)").fill("sharing password");
    await page.getByRole("button", { name: "Create live link" }).click();
    await page.getByRole("button", { name: "Show QR code" }).click();
    const qr = page.getByRole("img", { name: "Live invitation QR code" });
    await expect(qr).toBeVisible();
    const pixels = await qr.evaluate(
      (canvas) => canvas.toDataURL().split(",")[1],
    );
    await guest.getByRole("button", { name: "Scan" }).click();
    await guest.locator(".invite-scanner input").setInputFiles({
      name: "qr.png",
      mimeType: "image/png",
      buffer: Buffer.from(pixels, "base64"),
    });
    await expect(guest).toHaveURL(/\/$/);
    await guest.getByRole("button", { name: "Open invitation" }).click();
    await expect(guest).toHaveURL(/\/join$/);
    const password = guest.getByLabel("Password (if the sender gave you one)");
    const join = guest.getByRole("button", { name: "Join session" });
    await password.fill("wrong");
    await join.click();
    await expect(guest.getByRole("alert")).toContainText("Couldn’t join");
    await expect(
      page.getByText("Wrong password from Recipient (self-declared name)."),
    ).toBeVisible({ timeout: 15000 });
    await password.fill("sharing password");
    await join.click();
    await expect(
      guest.getByText("Waiting for the sender to approve this device…"),
    ).toBeVisible();
    await expect(guest.getByLabel("Shared files")).toBeHidden();
    await page
      .getByRole("button", { name: "Approve" })
      .click({ timeout: 15000 });
    const shared = guest.getByLabel("Shared files");
    await expect(shared).toBeVisible({ timeout: 35000 });
    await shared.selectOption({ label: "two.txt (3 B)" });
    await guest.getByRole("button", { name: "Request file" }).click();
    await guest.getByRole("button", { name: "Accept for download" }).click();
    await expect(guest.getByText("Ready to download")).toBeVisible();
    const download = guest.waitForEvent("download");
    await guest.getByRole("button", { name: "Download file" }).click();
    const saved = await download;
    expect(saved.suggestedFilename()).toBe("two.txt");
    await expect(
      page.getByText("Waiting for the receiver to verify the saved file…"),
    ).toBeVisible();
    await guest
      .locator(".file-transfers section:visible input[type=file]")
      .setInputFiles(await saved.path());
    await expect(page.getByText("1 of 2 files verified")).toBeVisible();
    const link = page.getByLabel("Invitation link");
    const original = await link.inputValue();
    await page.getByRole("button", { name: "Block device" }).click();
    await expect(link).not.toHaveValue(original);
    await expect(guest.getByRole("alert")).toContainText(
      /ended|removed|expired/,
      { timeout: 25000 },
    );
    await page.getByRole("button", { name: "Stop session" }).click();
  } finally {
    await guest.close();
  }
});
