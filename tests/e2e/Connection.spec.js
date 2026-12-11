import { expect, firefox, test, webkit } from "@playwright/test";

function observeConnections() {
  const NativePeer = window.RTCPeerConnection;
  const NativeSocket = window.WebSocket;
  const peers = [];
  const sockets = [];
  const channels = new Map();
  const probes = {};
  function watch(channel) {
    channels.set(channel.label, channel);
    channel.addEventListener("message", ({ data }) => {
      probes[channel.label] =
        typeof data === "string" ? data : Array.from(new Uint8Array(data));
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
  window.bloopTest = { peers, channels, probes, sockets };
}

async function onboard(page, url, name) {
  await page.addInitScript(observeConnections);
  await page.goto(url);
  await page.getByLabel("Display name").fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
}

for (const [engine, guestBrowser] of [
  ["Firefox", firefox],
  ["WebKit", webkit],
]) {
  test(`Chromium and ${engine} connect, exchange data on both channels and recover signalling`, async ({
    page,
  }) => {
    test.setTimeout(95000);
    const browser = await guestBrowser.launch();
    const guest = await browser.newPage();
    try {
      await onboard(page, "/", "Test sender");
      await page.getByRole("button", { name: "Connect" }).click();
      await page.getByRole("button", { name: "Create live link" }).click();
      const link = page.getByLabel("Invitation link");
      await expect(link).toHaveValue(/^http:\/\/127\.0\.0\.1:\d+\/join#/);
      await onboard(guest, await link.inputValue(), "Test guest");
      await guest.getByRole("button", { name: "Join session" }).click();
      await expect(
        guest.getByText("Waiting for the sender to approve this device…"),
      ).toBeVisible();
      expect(await guest.evaluate(() => window.bloopTest.peers.length)).toBe(0);
      if (engine === "Firefox")
        await page
          .getByLabel("Send files to this device")
          .check({ timeout: 20000 });
      await page
        .getByRole("button", { name: "Approve" })
        .click({ timeout: 20000 });
      const ownerStatus = page.getByRole("list", {
        name: "Browser connections",
      });
      const guestStatus = guest.getByRole("list", {
        name: "Browser connections",
      });
      await expect(ownerStatus.getByText("Connected · Direct")).toBeVisible({
        timeout: 40000,
      });
      await expect(
        guestStatus.getByText(/^Connected · (Direct|Route unknown)$/),
      ).toBeVisible({ timeout: 40000 });

      await page.evaluate(() => {
        const { channels } = window.bloopTest;
        channels.get("control").send("step-08 control probe");
        channels.get("file").send(new Uint8Array([8, 4, 2]));
      });
      await expect
        .poll(() => guest.evaluate(() => window.bloopTest.probes))
        .toEqual({ control: "step-08 control probe", file: [8, 4, 2] });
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
      await guest.evaluate(() =>
        window.bloopTest.channels.get("control").send("still connected"),
      );
      await expect
        .poll(() => page.evaluate(() => window.bloopTest.probes.control))
        .toBe("still connected");

      if (engine === "Firefox") {
        await expect(
          page.getByRole("button", { name: "Choose file to send" }),
        ).toBeVisible();
        await expect(
          guest.getByRole("button", { name: "Choose file to send" }),
        ).toBeHidden();
        await page.locator("[data-source]").setInputFiles({
          name: "stream.bin",
          mimeType: "application/octet-stream",
          buffer: Buffer.alloc(300000, 27),
        });
        await guest
          .getByRole("button", { name: "Accept for download" })
          .click();
        await expect(
          guest.getByText("Ready to download", { exact: true }),
        ).toBeVisible();
        const downloaded = guest.waitForEvent("download");
        await guest.getByRole("button", { name: "Download file" }).click();
        const saved = await downloaded;
        await expect(
          page.getByText("Waiting for the receiver to verify the saved file…"),
        ).toBeVisible();
        await guest
          .locator(".file-transfers section:visible input[type=file]")
          .setInputFiles(await saved.path());
        await expect(
          page.getByText("Saved and verified", { exact: true }),
        ).toBeVisible();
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
