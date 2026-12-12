import { readFile } from "node:fs/promises";
import { expect, test } from "./LocalApp.js";

async function onboard(page, url, name) {
  await page.goto(url);
  await page.getByLabel("Display name").fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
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

async function send(page, text, format = "text") {
  await page.getByLabel("Format").selectOption(format);
  await page.getByLabel("Message", { exact: true }).fill(text);
  await page.getByRole("button", { name: "Send message" }).click();
}

test("authorized browsers exchange private and group messages, handle simulated clipboard denial and decide requests", async ({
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
    await page.getByText("More options").click();
    await page.getByLabel("Allow me to send files").check();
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
        receiver.getByText("Messages and requests", { exact: true }),
      ).toBeHidden();
      await page
        .getByRole("button", { name: "Approve", exact: true })
        .click({ timeout: 20000 });
      await receiver
        .getByText("Messages and requests", { exact: true })
        .waitFor({ state: "visible", timeout: 35000 });
    }
    await expect(
      page.getByText("Messages and requests", { exact: true }),
    ).toBeVisible();
    for (const device of [page, guest, other])
      await expect(device.locator(".location-panel")).toBeHidden();
    await page
      .getByLabel("To", { exact: true })
      .selectOption({ label: "Phone" });
    await send(page, "<b>literal text</b>", "code");
    await expect(history(guest).locator("code")).toHaveText(
      "<b>literal text</b>",
    );
    await expect(history(guest).locator("b")).toHaveCount(0);
    await expect(history(page).getByText("Phone: delivered")).toBeVisible();
    await guest.getByRole("button", { name: "Send read receipt" }).click();
    await expect(history(page).getByText("Phone: read")).toBeVisible();

    await guest.getByLabel("To", { exact: true }).selectOption("group");
    await send(guest, "https://example.org/", "link");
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
      .getByRole("button", { name: "Read clipboard into draft" })
      .click();
    await expect(
      guest.getByText("Use your device’s Paste command in the message field."),
    ).toBeVisible();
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

    await guest.getByLabel("Ask the sender for").selectOption("screen");
    await guest.getByRole("button", { name: "Send request" }).click();
    await page.getByRole("button", { name: "Reject request" }).click();
    await expect(guest.getByText(/screen request · rejected/)).toBeVisible();
    await expect(
      guest.getByRole("button", { name: "Accept for download" }),
    ).toBeHidden();

    await guest.getByLabel("Ask the sender for").selectOption("camera");
    await guest.getByRole("button", { name: "Send request" }).click();
    await page.getByRole("button", { name: "Approve request" }).click();
    await expect(guest.getByText(/camera request · approved/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Open call controls" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "End call" })).toBeHidden();
    await expect(
      guest.getByRole("button", { name: "Accept call" }),
    ).toBeHidden();
    for (const device of [page, guest])
      expect(await device.evaluate(() => window.captureRequests)).toBe(0);

    await guest.getByLabel("Ask the sender for").selectOption("file");
    await guest.getByRole("button", { name: "Send request" }).click();
    await page.getByRole("button", { name: "Approve request" }).click();
    await expect(guest.getByText(/file request · approved/)).toBeVisible();
    await expect(
      guest.getByRole("button", { name: "Accept for download" }),
    ).toBeHidden();
    await page
      .getByRole("listitem")
      .filter({ hasText: /file request · approved/ })
      .locator("input[type=file]")
      .setInputFiles({
        name: "request.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("requested file"),
      });
    await expect(
      guest.getByRole("button", { name: "Accept for download" }),
    ).toBeVisible();
    const download = guest.waitForEvent("download");
    await guest.getByRole("button", { name: "Accept for download" }).click();
    expect(await readFile(await (await download).path(), "utf8")).toBe(
      "requested file",
    );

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
    await page.getByRole("button", { name: "Emergency stop session" }).click();
    await expect(history(guest)).toBeHidden();
    await expect(history(guest).locator("li")).toHaveCount(0);
  } finally {
    await guest.close();
    await other.close();
  }
});
