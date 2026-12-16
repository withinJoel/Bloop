import { readFile } from "node:fs/promises";
import { firefox, webkit } from "@playwright/test";
import { expect, skipIntro, test } from "./LocalApp.js";

function observeConnections() {
  const NativePeer = window.RTCPeerConnection;
  const NativeSocket = window.WebSocket;
  const peers = [];
  const sockets = [];
  const probes = { plaintext: false, control: 0, file: 0 };
  function watch(channel) {
    channel.addEventListener("message", ({ data }) => {
      const bytes = new Uint8Array(data);
      if (
        typeof data === "string" ||
        (channel.label === "file" &&
          bytes.slice(-64).every((byte) => byte === 27)) ||
        (channel.label === "control" &&
          new TextDecoder().decode(bytes).includes("private probe"))
      )
        probes.plaintext = true;
      probes[channel.label]++;
    });
    return channel;
  }
  window.RTCPeerConnection = class extends NativePeer {
    constructor(configuration) {
      super(configuration);
      peers.push(this);
      this.addEventListener("datachannel", ({ channel }) => watch(channel));
    }
    createDataChannel(label, configuration) {
      return watch(super.createDataChannel(label, configuration));
    }
  };
  window.WebSocket = class extends NativeSocket {
    constructor(url) {
      super(url);
      if (new URL(url).pathname === "/api/signal") sockets.push(this);
    }
  };
  window.bloopTest = { peers, probes, sockets };
}

async function onboard(page, url, name) {
  await page.addInitScript(observeConnections);
  await page.goto(url);
  await skipIntro(page);
  await page.getByRole("textbox", { name: "Display name" }).fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
  // A first visit that is not an invitation shows a celebration first.
  if (new URL(page.url()).pathname !== "/join")
    await page.getByRole("button", { name: "Let’s go" }).click();
}

for (const [engine, guestBrowser] of [
  ["Firefox", firefox],
  ["WebKit", webkit],
]) {
  test(`Chromium and ${engine} connect, exchange data on both channels and recover signalling`, async ({
    page,
  }) => {
    test.setTimeout(150000);
    const browser = await guestBrowser.launch();
    const guest = await browser.newPage();
    try {
      await onboard(page, "/", "Test sender");
      await page.getByRole("button", { name: "Connect" }).click();
      await page.getByText("More options").click();
      await page
        .getByRole("checkbox", { name: "Tampering protection" })
        .check();
      await page.getByRole("button", { name: "Create live link" }).click();
      const link = page.getByLabel("Invitation link");
      await expect(link).toHaveValue(/^http:\/\/127\.0\.0\.1:\d+\/join#.+\.t$/);
      await onboard(guest, await link.inputValue(), "Test guest");
      // The app hides Join when the browser has no WebRTC. Some WebKit builds,
      // such as Playwright's on Windows, have none.
      test.skip(
        !(await guest.evaluate(
          () =>
            globalThis.isSecureContext &&
            typeof globalThis.RTCPeerConnection === "function",
        )),
        `${engine} in this Playwright build has no WebRTC`,
      );
      await guest.getByRole("button", { name: "Join session" }).click();
      await expect(
        guest.getByText("Waiting for the sender to approve this device…"),
      ).toBeVisible();
      expect(await guest.evaluate(() => window.bloopTest.peers.length)).toBe(0);
      await page
        .getByRole("button", { name: "Admit", exact: true })
        .click({ timeout: 20000 });
      const ownerStatus = page.getByRole("list", {
        name: "Browser connections",
      });
      const guestStatus = guest.getByRole("list", {
        name: "Browser connections",
      });
      await expect(
        ownerStatus.getByText("Connected", { exact: true }),
      ).toBeVisible({
        timeout: 40000,
      });
      await expect(
        guestStatus.getByText("Connected", { exact: true }),
      ).toBeVisible({ timeout: 40000 });

      // Tampering protection: both screens work out the same 12 emojis.
      const ownerCode = ownerStatus.locator("[data-safety-code]");
      const guestCode = guestStatus.locator("[data-safety-code]");
      const compare = { name: /^Compare emojis with / };
      const ownerToggle = ownerStatus.getByRole("button", compare);
      const guestToggle = guestStatus.getByRole("button", compare);
      await expect(ownerToggle).toBeVisible();
      await expect(ownerCode).toBeHidden();
      await ownerToggle.hover();
      await expect(ownerCode).toBeVisible();
      await ownerCode.hover();
      await expect(ownerCode).toBeVisible();
      await page.mouse.move(0, 0);
      await expect(ownerCode).toBeHidden();
      await ownerToggle.focus();
      await expect(ownerCode).toBeVisible();
      await expect(guestCode).toBeHidden();
      await guestToggle.click();
      await expect(guestCode).toBeVisible();
      const emojis = await ownerCode.textContent();
      expect(Array.from(emojis)).toHaveLength(12);
      expect(await guestCode.textContent()).toBe(emojis);
      await ownerToggle.press("Escape");
      await expect(ownerCode).toBeHidden();
      await expect(guestCode).toBeVisible();

      async function message(from, to, text) {
        await from.getByLabel("Message", { exact: true }).fill(text);
        await from.getByRole("button", { name: "Send message" }).click();
        await expect(
          to.getByRole("log", { name: "Recent messages" }).getByText(text),
        ).toBeVisible();
      }
      await message(page, guest, "private probe before reconnect");
      await guest.evaluate(() => window.bloopTest.sockets.at(-1).close());
      await expect
        .poll(
          () =>
            guest.evaluate(() => ({
              sockets: window.bloopTest.sockets.length,
              ready: window.bloopTest.sockets.at(-1).readyState,
            })),
          { timeout: 15000 },
        )
        .toEqual({ sockets: 2, ready: 1 });
      await expect(guest.getByText("Signalling connected.")).toBeVisible();
      expect(await guest.evaluate(() => window.bloopTest.peers.length)).toBe(1);
      await message(guest, page, "private probe after reconnect");

      if (engine === "Firefox") {
        await expect(
          page.getByRole("button", { name: "Choose file to send" }),
        ).toBeVisible();
        await expect(
          guest.getByRole("button", { name: "Choose file to send" }),
        ).toBeHidden();
        await page.locator("input[data-source]").setInputFiles({
          name: "stream.bin",
          mimeType: "application/octet-stream",
          buffer: Buffer.alloc(300000, 27),
        });
        const downloaded = guest.waitForEvent("download");
        await guest
          .getByRole("button", { name: "Accept for download" })
          .click();
        const saved = await downloaded;
        expect(saved.suggestedFilename()).toBe("stream.bin");
        expect(await readFile(await saved.path())).toEqual(
          Buffer.alloc(300000, 27),
        );
        expect(
          await guest.evaluate(() => window.bloopTest.probes.file),
        ).toBeGreaterThan(1);
        await expect(
          page.getByText("Download requested", { exact: true }),
        ).toBeVisible();
      }

      for (const device of [page, guest]) {
        const probes = await device.evaluate(() => window.bloopTest.probes);
        expect(probes.control).toBeGreaterThan(1);
        expect(probes.plaintext).toBe(false);
      }
      await page.getByRole("button", { name: "Stop session" }).click();
      await expect(guest.getByRole("alert")).toContainText(
        /ended|removed|expired/,
        { timeout: 25000 },
      );
      await expect
        .poll(() =>
          guest.evaluate(() => window.bloopTest.peers.at(-1).connectionState),
        )
        .toBe("closed");
    } finally {
      await browser.close();
    }
  });
}
