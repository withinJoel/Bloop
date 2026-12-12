import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, open, readFile } from "node:fs/promises";
import { dirname } from "node:path";
import { expect, test } from "@playwright/test";

async function onboard(page, name, url = "/") {
  await page.goto(url);
  await page.getByLabel("Display name").fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
}

async function digest(path) {
  const hash = createHash("sha256");
  for await (const bytes of createReadStream(path)) hash.update(bytes);
  return hash.digest("hex");
}

test("scan the sender QR, gate file requests, and download automatically after acceptance", async ({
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
    for (const [index, name] of ["two", "one"].entries()) {
      await shared.selectOption({ label: `${name}.txt (3 B)` });
      await guest.getByRole("button", { name: "Request file" }).click();
      const download = guest.waitForEvent("download");
      await guest.getByRole("button", { name: "Accept for download" }).click();
      const saved = await download;
      expect(saved.suggestedFilename()).toBe(`${name}.txt`);
      expect(await readFile(await saved.path(), "utf8")).toBe(name);
      await expect(
        page.getByText(`${index + 1} of 2 downloads requested`),
      ).toBeVisible();
    }
    const link = page.getByLabel("Invitation link");
    const original = await link.inputValue();
    await page
      .getByRole("button", { name: "Remove two.txt", exact: true })
      .click();
    await expect(shared.locator("option")).toHaveCount(1);
    await page
      .locator(".share-selection input")
      .first()
      .setInputFiles({
        name: "new.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("new"),
      });
    await expect(shared.locator("option")).toHaveText([
      "one.txt (3 B)",
      "new.txt (3 B)",
    ]);
    await expect(link).toHaveValue(original);
    await page.getByRole("button", { name: "Clear selection" }).click();
    await expect(shared).toBeHidden();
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

test("a 64 MiB download starts while bytes are still arriving", async ({
  page,
  browser,
}, testInfo) => {
  test.setTimeout(150000);
  const guest = await browser.newPage({ acceptDownloads: true });
  try {
    const source = testInfo.outputPath("stream-fixture.bin");
    await mkdir(dirname(source), { recursive: true });
    const file = await open(source, "wx");
    try {
      await file.truncate(64 * 1024 * 1024);
    } finally {
      await file.close();
    }
    await onboard(page, "Streaming sender");
    await page.getByRole("button", { name: "Connect" }).click();
    await page.getByRole("button", { name: "Create live link" }).click();
    const link = page.getByLabel("Invitation link");
    await expect(link).toHaveValue(/\/join#/);
    await onboard(guest, "Streaming recipient", await link.inputValue());
    await guest.getByRole("button", { name: "Join session" }).click();
    await page
      .getByLabel("Send files to this device")
      .check({ timeout: 20000 });
    await page.getByRole("button", { name: "Approve" }).click();
    const chooser = page.getByRole("button", { name: "Choose file to send" });
    await expect(chooser).toBeVisible({ timeout: 40000 });
    await page.locator("[data-source]").setInputFiles(source);
    const download = guest.waitForEvent("download");
    await guest.getByRole("button", { name: "Accept for download" }).click();
    const saved = await download;
    expect(new URL(saved.url()).pathname).toMatch(
      /^\/_bloop-download\/[0-9a-f]{32}$/,
    );
    await expect(
      guest.getByText("Streaming to browser downloads"),
    ).toBeVisible();
    expect(
      await guest
        .getByRole("progressbar", { name: "File bytes received" })
        .evaluate((progress) => progress.value),
    ).toBeLessThan(1);
    expect(saved.suggestedFilename()).toBe("stream-fixture.bin");
    expect(await digest(await saved.path())).toBe(await digest(source));
    await expect(
      page.getByText("Download requested", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Stop session" }).click();
  } finally {
    await guest.close();
  }
});
