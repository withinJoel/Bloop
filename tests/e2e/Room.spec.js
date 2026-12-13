import { readFile } from "node:fs/promises";
import { expect, skipIntro, test } from "./LocalApp.js";

async function onboard(page, url, name) {
  await page.goto(url);
  await skipIntro(page);
  await page.getByRole("textbox", { name: "Display name" }).fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
  // A first visit that is not an invitation shows a celebration first.
  if (new URL(page.url()).pathname !== "/join")
    await page.getByRole("button", { name: "Let’s go" }).click();
}

const history = (page) => page.getByRole("log", { name: "Recent messages" });

function observeCaptureRequests() {
  window.captureRequests = 0;
  const simulateDenial = () => {
    window.captureRequests++;
    return Promise.reject(
      new DOMException("Simulated denial", "NotAllowedError"),
    );
  };
  navigator.mediaDevices.getUserMedia = simulateDenial;
  navigator.mediaDevices.getDisplayMedia = simulateDenial;
}

async function send(page, text) {
  await page.getByLabel("Message", { exact: true }).fill(text);
  await page.getByRole("button", { name: "Send message" }).click();
}

test("authorized browsers exchange private and group messages, and handle simulated clipboard denial", async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);
  const guest = await browser.newPage();
  const other = await browser.newPage();
  try {
    await Promise.all(
      [page, guest].map((device) =>
        device.addInitScript(observeCaptureRequests),
      ),
    );
    await guest.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          readText: () => Promise.reject(new Error("Simulated denial")),
          writeText: () => Promise.reject(new Error("Simulated denial")),
        },
      });
    });
    await onboard(page, "/", "Desktop");
    await page.getByRole("button", { name: "Connect" }).click();
    await page.getByRole("button", { name: "Create live link" }).click();
    const invite = page.getByLabel("Invitation link");
    await expect(invite).toBeVisible();
    for (const [receiver, name] of [
      [guest, "Phone"],
      [other, "Tablet"],
    ]) {
      await onboard(receiver, await invite.inputValue(), name);
      await receiver.getByRole("button", { name: "Join session" }).click();
      await expect(
        receiver.getByText("Messages", { exact: true }),
      ).toBeHidden();
      await page
        .getByRole("button", { name: "Admit", exact: true })
        .click({ timeout: 20000 });
      await receiver
        .getByText("Messages", { exact: true })
        .waitFor({ state: "visible", timeout: 35000 });
    }
    await expect(page.getByText("Messages", { exact: true })).toBeVisible();
    for (const device of [page, guest, other])
      await expect(
        device.getByRole("button", { name: "Share location" }),
      ).toBeHidden();
    await page
      .getByLabel("To", { exact: true })
      .selectOption({ label: "Phone" });
    await send(page, "<b>literal text</b>");
    await expect(history(guest).getByText("<b>literal text</b>")).toBeVisible();
    await expect(history(guest).locator("b")).toHaveCount(0);
    await expect(history(page).getByText("Phone: delivered")).toBeVisible();

    await guest.getByLabel("To", { exact: true }).selectOption("group");
    await send(guest, "https://example.org/");
    await expect(
      history(other).getByRole("link", { name: "https://example.org/" }),
    ).toHaveAttribute("href", "https://example.org/");
    await expect(
      history(other).getByText("Phone", { exact: true }),
    ).toBeVisible();
    await expect(history(other).getByText("<b>literal text</b>")).toHaveCount(
      0,
    );

    await guest
      .getByLabel("To", { exact: true })
      .selectOption({ label: "Sender" });
    await send(guest, "Manual paste");
    await expect(history(page).getByText("Manual paste")).toBeVisible();
    await history(guest)
      .getByRole("button", { name: "Copy text" })
      .last()
      .click();
    await expect(guest.getByLabel("Text to copy manually")).toHaveValue(
      "Manual paste",
    );

    for (const device of [page, guest])
      expect(await device.evaluate(() => window.captureRequests)).toBe(0);

    const exportDownload = guest.waitForEvent("download");
    await guest.getByRole("button", { name: "Export recent messages" }).click();
    const exported = JSON.parse(
      await readFile(await (await exportDownload).path(), "utf8"),
    );
    expect(exported.map(({ text }) => text)).toEqual([
      "<b>literal text</b>",
      "https://example.org/",
      "Manual paste",
    ]);
    await page.getByRole("button", { name: "Stop session" }).click();
    await expect(history(guest)).toBeHidden();
    await expect(history(guest).locator("li")).toHaveCount(0);
  } finally {
    await guest.close();
    await other.close();
  }
});
