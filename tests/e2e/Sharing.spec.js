import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  mkdir,
  mkdtemp,
  open,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, skipIntro, test } from "./LocalApp.js";

async function onboard(page, name, url = "/") {
  await page.goto(url);
  await skipIntro(page);
  await page.getByRole("textbox", { name: "Display name" }).fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
  // A first visit that is not an invitation shows a celebration first.
  if (new URL(page.url()).pathname !== "/join")
    await page.getByRole("button", { name: "Let’s go" }).click();
}

test("Send shows a local image thumbnail before creating a link", async ({
  page,
}) => {
  await onboard(page, "Sender");
  await page.getByRole("button", { name: "Send" }).click();
  await page
    .locator(".share-selection input")
    .first()
    .setInputFiles("web/src/Bloop.png");
  const thumbnail = page.locator(".share-selection img.file-thumb");
  await expect(thumbnail).toBeVisible();
  await expect
    .poll(() => thumbnail.evaluate((image) => image.naturalWidth))
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "Clear selection" }).click();
  await expect(thumbnail).toHaveCount(0);
});

test("session buttons show progress and recover after a failed request", async ({
  page,
  browser,
}) => {
  async function checkPending(view, action, label, progress, motion) {
    await view.emulateMedia({ reducedMotion: motion });
    const request = Promise.withResolvers();
    await view.route(`**/api/${action}`, (route) => request.resolve(route), {
      times: 1,
    });
    const button = view.getByRole("button", { name: label });
    await button.click();
    const route = await request.promise;
    const pending = view.locator(".session-form button[type=submit]");
    try {
      await expect(pending).toBeDisabled();
      await expect(pending.locator("[data-loading]")).toBeVisible();
      await expect(view.locator("[data-submit-status]")).toHaveText(progress);
      const animation = await pending.evaluate(
        (element) => getComputedStyle(element, "::after").animationName,
      );
      expect(animation).toBe(motion === "reduce" ? "none" : "session-wave");
    } finally {
      await route.fulfill({ status: 503 });
    }
    await expect(button).toBeEnabled();
    await expect(view.locator("[data-submit-status]")).toBeEmpty();
  }

  await onboard(page, "Host");
  await page.getByRole("button", { name: "Connect" }).click();
  await checkPending(
    page,
    "create",
    "Create live link",
    "Creating link…",
    "no-preference",
  );
  await page.getByRole("button", { name: "Create live link" }).click();
  const link = page.getByLabel("Invitation link");
  await expect(link).toHaveValue(/\/join#/);
  const guest = await browser.newPage();
  try {
    await onboard(guest, "Guest", await link.inputValue());
    await checkPending(guest, "join", "Join session", "Joining…", "reduce");
  } finally {
    await guest.close();
  }
});

async function digest(path) {
  const hash = createHash("sha256");
  for await (const bytes of createReadStream(path)) hash.update(bytes);
  return hash.digest("hex");
}

async function writeStreamingFixture(path, sizeMiB) {
  const file = await open(path, "wx");
  try {
    const block = Buffer.alloc(1024 * 1024);
    for (let index = 0; index < sizeMiB; index++) {
      block.fill(index % 251);
      block.writeUInt32LE(index);
      await file.writeFile(block);
    }
  } finally {
    await file.close();
  }
}

function simulateSlowFileChannel() {
  const channel = RTCDataChannel.prototype;
  const bufferedAmount = Object.getOwnPropertyDescriptor(
    channel,
    "bufferedAmount",
  );
  const send = channel.send;
  let heldChannel;
  let sentBytes = 0;
  let released = false;
  Object.defineProperty(channel, "bufferedAmount", {
    ...bufferedAmount,
    get() {
      if (this === heldChannel && !released) return 16 * 1024 * 1024;
      return bufferedAmount.get.call(this);
    },
  });
  channel.send = function (data) {
    send.call(this, data);
    if (this.label === "file" && !released) {
      sentBytes += data.byteLength;
      if (sentBytes >= 512 * 1024) heldChannel = this;
    }
  };
  window.releaseSimulatedBackpressure = () => {
    released = true;
    heldChannel?.dispatchEvent(new Event("bufferedamountlow"));
  };
}

test("scan the sender QR, gate file requests, and download automatically after acceptance", async ({
  page,
  browser,
}, testInfo) => {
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
      .setInputFiles({
        name: "empty.bin",
        mimeType: "application/octet-stream",
        buffer: Buffer.alloc(0),
      });
    const folder = testInfo.outputPath("FixtureFolder");
    const nestedFile = join(folder, "nested", "one.bin");
    await mkdir(dirname(nestedFile), { recursive: true });
    await writeFile(nestedFile, Buffer.from([0x42]));
    await page.locator("input[webkitdirectory]").setInputFiles(folder);
    await expect(page.getByText("2 selected")).toBeVisible();
    await page.getByText("More options").click();
    await page.getByLabel("Link expiry").selectOption("5m");
    await page.getByRole("checkbox", { name: "Set a password" }).check();
    await page.getByLabel("Password", { exact: true }).fill("sharing password");
    await page.getByRole("button", { name: "Create live link" }).click();
    const showQr = page.getByRole("button", { name: "Show QR code" });
    const qr = page.getByRole("img", { name: "Live invitation QR code" });
    await showQr.hover();
    await expect(qr).toBeHidden();
    // A newer deployment may have removed this tab's lazy JavaScript assets.
    const missingAsset = (route) => route.fulfill({ status: 404 });
    await page.route("**/assets/*.js", missingAsset);
    await showQr.click();
    await expect(qr).toBeVisible();
    await page.unroute("**/assets/*.js", missingAsset);
    await page.keyboard.press("Escape");
    await expect(qr).toBeHidden();
    await showQr.click();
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
    const password = guest.getByLabel("Password", { exact: true });
    const joinButton = guest.getByRole("button", { name: "Join session" });
    await password.fill("wrong");
    await joinButton.click();
    await expect(guest.getByRole("alert")).toContainText("Couldn’t join", {
      timeout: 15000,
    });
    await expect(page.getByText("Wrong password from Recipient.")).toBeVisible({
      timeout: 15000,
    });
    await password.fill("sharing password");
    await joinButton.click();
    await expect(
      guest.getByText("Waiting for the sender to approve this device…"),
    ).toBeVisible();
    await expect(
      guest.getByRole("list", { name: "Shared files" }),
    ).toBeHidden();
    await page
      .getByRole("button", { name: "Admit", exact: true })
      .click({ timeout: 15000 });
    const shared = guest.getByRole("list", { name: "Shared files" });
    await expect(shared).toBeVisible({ timeout: 35000 });
    const fixtures = [
      {
        path: "FixtureFolder/nested/one.bin",
        name: "one.bin",
        bytes: Buffer.from([0x42]),
      },
      { path: "empty.bin", name: "empty.bin", bytes: Buffer.alloc(0) },
    ];
    for (const [index, { path, name, bytes }] of fixtures.entries()) {
      const download = guest.waitForEvent("download");
      await guest
        .getByRole("button", { name: `Download ${path}`, exact: true })
        .click();
      const saved = await download;
      expect(saved.suggestedFilename()).toBe(name);
      expect(await readFile(await saved.path())).toEqual(bytes);
      await expect(
        page.getByText(`${index + 1} of 2 downloads requested`),
      ).toBeVisible();
    }
    const link = page.getByLabel("Invitation link");
    const original = await link.inputValue();
    await page
      .getByRole("button", {
        name: "Remove FixtureFolder/nested/one.bin",
        exact: true,
      })
      .click();
    await expect(shared.locator("li")).toHaveCount(1);
    await page
      .locator(".share-selection input")
      .first()
      .setInputFiles({
        name: "new.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("new"),
      });
    await expect(shared.locator("bdi")).toHaveText(["empty.bin", "new.txt"]);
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

for (const sizeMiB of [100, 256]) {
  const simulateBackpressure = sizeMiB === 100;
  test(`${sizeMiB} MiB streaming download${simulateBackpressure ? " with simulated backpressure and pause" : ""}`, async ({
    page,
    browser,
  }) => {
    test.setTimeout(240000);
    const guest = await browser.newPage({ acceptDownloads: true });
    let fixtureDirectory;
    try {
      fixtureDirectory = await mkdtemp(join(tmpdir(), "bloop-stream-"));
      const filename = `stream-${sizeMiB}.bin`;
      const source = join(fixtureDirectory, filename);
      await writeStreamingFixture(source, sizeMiB);
      if (simulateBackpressure)
        await page.addInitScript(simulateSlowFileChannel);
      await onboard(page, "Streaming sender");
      await page.getByRole("button", { name: "Connect" }).click();
      await page.getByRole("button", { name: "Create live link" }).click();
      const link = page.getByLabel("Invitation link");
      await expect(link).toHaveValue(/\/join#/);
      await onboard(guest, "Streaming recipient", await link.inputValue());
      await guest.getByRole("button", { name: "Join session" }).click();
      await page
        .getByRole("button", { name: "Admit", exact: true })
        .click({ timeout: 20000 });
      const chooser = page.getByRole("button", { name: "Choose file to send" });
      await expect(chooser).toBeVisible({ timeout: 40000 });
      await page.locator("input[data-source]").setInputFiles(source);
      const download = guest.waitForEvent("download", { timeout: 30000 });
      const accept = guest.getByRole("button", { name: "Accept for download" });
      await expect(accept).toBeVisible();
      const start = performance.now();
      await accept.click();
      const saved = await download;
      expect(new URL(saved.url()).pathname).toMatch(
        /^\/_bloop-download\/[0-9a-f]{32}$/,
      );
      if (simulateBackpressure) {
        await expect(
          guest.getByText("Streaming to browser downloads"),
        ).toBeVisible();
        const progress = guest.getByRole("progressbar", {
          name: "File bytes received",
        });
        await expect
          .poll(() => progress.evaluate((bar) => bar.value))
          .toBeGreaterThan(0);
        expect(await progress.evaluate((bar) => bar.value)).toBeLessThan(1);
        await guest.getByRole("button", { name: "Pause", exact: true }).click();
        await expect(
          page.getByText("Paused on the other device"),
        ).toBeVisible();
        await page.evaluate(() => window.releaseSimulatedBackpressure());
        await expect(guest.getByText("Paused on this device")).toBeVisible();
        await guest
          .getByRole("button", { name: "Resume", exact: true })
          .click();
      }
      expect(saved.suggestedFilename()).toBe(filename);
      const savedPath = await saved.path();
      const seconds = (performance.now() - start) / 1000;
      expect((await stat(savedPath)).size).toBe(sizeMiB * 1024 * 1024);
      expect(await digest(savedPath)).toBe(await digest(source));
      if (!simulateBackpressure)
        console.log(
          `Verified ${sizeMiB} MiB in ${seconds.toFixed(2)} s (${(sizeMiB / seconds).toFixed(2)} MiB/s, accept to saved file)`,
        );
      await expect(
        page.getByText("Download requested", { exact: true }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Stop session" }).click();
    } finally {
      try {
        await Promise.all([guest.close(), page.close()]);
      } finally {
        if (fixtureDirectory)
          await rm(fixtureDirectory, {
            recursive: true,
            force: true,
            maxRetries: 3,
          });
      }
    }
  });
}

test("Stop session rejects a forwarded Send invitation before expiry", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  await onboard(page, "Designer");
  await page.getByRole("button", { name: "Send" }).click();
  await page
    .locator(".share-selection input")
    .first()
    .setInputFiles({
      name: "draft.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Sample draft"),
    });
  await page.getByRole("button", { name: "Create live link" }).click();
  const link = page.getByLabel("Invitation link");
  await expect(link).toHaveValue(/\/join#/);
  const invitation = await link.inputValue();
  const guest = await browser.newPage();
  try {
    await onboard(guest, "Client", invitation);
    await guest.getByRole("button", { name: "Join session" }).click();
    await expect(
      guest.getByText("Waiting for the sender to approve this device…"),
    ).toBeVisible();
    await expect(guest.getByText("draft.txt")).toBeHidden();
    await page
      .getByRole("button", { name: "Admit", exact: true })
      .click({ timeout: 15000 });
    await expect(
      guest.getByRole("button", { name: "Download draft.txt", exact: true }),
    ).toBeVisible({ timeout: 35000 });
    await page.getByRole("button", { name: "Stop session" }).click();
    await expect(page.getByRole("button", { name: "Send" })).toBeVisible();
  } finally {
    await guest.close();
  }

  // A fresh context rules out rejection caused by the original guest's state.
  const forwarded = await browser.newPage();
  try {
    await onboard(forwarded, "Visitor", invitation);
    const response = forwarded.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/api/join" &&
        res.request().method() === "POST",
    );
    await forwarded.getByRole("button", { name: "Join session" }).click();
    expect((await response).status()).toBe(403);
    await expect(forwarded.getByRole("alert")).toContainText("Couldn’t join");
    await expect(forwarded.getByText("draft.txt")).toBeHidden();
  } finally {
    await forwarded.close();
  }
});
