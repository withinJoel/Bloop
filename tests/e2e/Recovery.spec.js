import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, skipIntro, test } from "./LocalApp.js";

// Real browser channels and disk storage. Closing a channel simulates route loss.
function observeRecovery() {
  const trace = { starts: [], offset: 0, control: null };
  window.recoveryTrace = trace;
  const send = RTCDataChannel.prototype.send;
  RTCDataChannel.prototype.send = function (data) {
    if (this.label === "control") trace.control = this;
    return send.call(this, data);
  };
  // Inspect the receiver's own recovery metadata before encryption. Keep
  // the actual crypto and network path intact, and retain no file data.
  const encrypt = SubtleCrypto.prototype.encrypt;
  SubtleCrypto.prototype.encrypt = function (algorithm, key, data) {
    if (data instanceof Uint8Array && data[0] === 123) {
      const { type, payload } = JSON.parse(new TextDecoder().decode(data));
      if (type === "resume")
        trace.starts.push({ id: payload.transferId, offset: payload.offset });
      if (type === "ack") trace.offset = payload.durable ?? 0;
    }
    return encrypt.call(this, algorithm, key, data);
  };
}

async function onboard(page, url, name) {
  await page.goto(url);
  await skipIntro(page);
  await page.getByRole("textbox", { name: "Display name" }).fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
  // A first visit that is not an invitation shows a celebration first.
  if (new URL(page.url()).pathname !== "/join")
    await page.getByRole("button", { name: "Let’s go" }).click();
}

async function checkpoint(action) {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open("bloop-recovery", 1);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(
        "checkpoints",
        action === "corrupt" ? "readwrite" : "readonly",
      );
      const store = tx.objectStore("checkpoints");
      const request = store.getAll();
      request.onsuccess = () => {
        if (action === "corrupt")
          store.put({ ...request.result[0], prefix: "0".repeat(64) });
      };
      tx.oncomplete = () => resolve(request.result.length);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

for (const scenario of ["two rebuilds", "corrupt prefix", "revoked peer"]) {
  test("disk recovery with " + scenario, async ({ page, browser }) => {
    test.setTimeout(180000);
    const guest = await browser.newPage({ acceptDownloads: true });
    const contents = Buffer.alloc(16 * 1024 * 1024, 17);
    try {
      await guest.addInitScript(observeRecovery);
      await onboard(page, "/", "Owner");
      await page
        .getByRole("button", { name: "Send Share files and folders" })
        .click();
      await page.locator(".share-selection input").first().setInputFiles({
        name: "recovery.bin",
        mimeType: "application/octet-stream",
        buffer: contents,
      });
      await page.getByRole("button", { name: "Create live link" }).click();
      const link = page.getByLabel("Invitation link");
      await expect(link).toHaveValue(/\/join#/);
      await onboard(guest, await link.inputValue(), "Receiver");
      await guest.getByRole("button", { name: "Join session" }).click();
      await page
        .getByRole("button", { name: "Admit", exact: true })
        .click({ timeout: 20000 });
      await guest
        .getByText("Options", { exact: true })
        .click({ timeout: 40000 });
      await guest.getByLabel(/Allow disk recovery/).check();
      await guest
        .getByRole("button", { name: "Download recovery.bin" })
        .click();
      await expect
        .poll(() => guest.evaluate(() => window.recoveryTrace.offset), {
          timeout: 30000,
        })
        .toBeGreaterThan(0);
      if (scenario === "revoked peer") {
        await page.getByRole("button", { name: "Block device" }).click();
        await expect(guest.getByRole("alert")).toContainText(
          /ended|removed|expired/,
          { timeout: 25000 },
        );
      } else if (scenario === "corrupt prefix") {
        await guest.getByRole("button", { name: "Pause" }).click();
        await guest.evaluate(checkpoint, "corrupt");
        await guest.evaluate(() => window.recoveryTrace.control.close());
        await expect(
          guest.getByText(/saved bytes failed their prefix check/),
        ).toBeVisible({ timeout: 40000 });
      } else {
        // Observe early completion without leaving a rejecting promise on teardown.
        let saved;
        guest.once("download", (download) => {
          saved = download;
        });
        for (let generation = 1; generation <= 2; generation++) {
          const before = await guest.evaluate(() => {
            const trace = window.recoveryTrace;
            trace.control.close();
            return trace.offset;
          });
          await expect
            .poll(
              () => guest.evaluate(() => window.recoveryTrace.starts.length),
              { timeout: 40000 },
            )
            .toBe(generation + 1);
          const starts = await guest.evaluate(
            () => window.recoveryTrace.starts,
          );
          expect(starts[generation].id).not.toBe(starts[generation - 1].id);
          expect(starts[generation].offset).toBeGreaterThanOrEqual(before);
          await expect
            .poll(() => guest.evaluate(() => window.recoveryTrace.offset), {
              timeout: 15000,
            })
            .toBeGreaterThan(before);
        }
        await expect.poll(() => Boolean(saved), { timeout: 60000 }).toBe(true);
        const sha256 = (data) =>
          createHash("sha256").update(data).digest("hex");
        expect(sha256(await readFile(await saved.path()))).toBe(
          sha256(contents),
        );
        await page.getByText("Transfer receipts", { exact: true }).click();
        await expect(
          page.getByText(sha256(contents), { exact: false }),
        ).toBeVisible();
        return;
      }
      await expect.poll(() => guest.evaluate(checkpoint, "count")).toBe(0);
      expect(await guest.locator("[data-receipt]:visible").count()).toBe(0);
    } finally {
      await guest.close();
    }
  });
}
