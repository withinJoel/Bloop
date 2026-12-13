import { readFile } from "node:fs/promises";
import { expect, skipIntro, test } from "./LocalApp.js";

// Chromium's built-in fake microphone and camera. The screen picker and denial
// below are simulated. Media and data between the browsers use real WebRTC.
test.use({
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

const callPanel = (page) => page.locator(".call-panel");
// The muted-microphone icon on a person's tile. Tiles only show the name.
const mutedIcon = (page, name) =>
  callPanel(page)
    .locator(".call-tile")
    .filter({ hasText: name })
    .getByRole("img", { name: "Microphone off" });
const remote = (page, name, source) =>
  callPanel(page)
    .locator(".call-participants figure")
    .filter({ hasText: `${name} · ${source}` })
    .locator("video");

async function installFakeMedia(page, mode = "normal") {
  await page.addInitScript((mode) => {
    const media = navigator.mediaDevices;
    const gum = media.getUserMedia.bind(media);
    const observations = {
      captureCalls: 0,
      displayCalls: 0,
      tracks: [],
      connections: [],
      sockets: [],
    };
    window.fakeCallMedia = observations;
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(options) {
        super(options);
        observations.connections.push(this);
      }
    };
    window.WebSocket = class extends WebSocket {
      constructor(url) {
        super(url);
        if (new URL(url).pathname === "/api/signal")
          observations.sockets.push(this);
      }
    };
    media.getUserMedia = async (options) => {
      observations.captureCalls++;
      if (mode === "deny")
        throw new DOMException("Simulated denial", "NotAllowedError");
      const stream = await gum(options);
      observations.tracks.push(...stream.getTracks());
      return stream;
    };
    media.getDisplayMedia = async (options) => {
      observations.displayCalls++;
      observations.displayGesture = navigator.userActivation.isActive;
      observations.displayAudio = options.audio;
      if (mode === "deny")
        throw new DOMException(
          "Simulated picker cancellation",
          "NotAllowedError",
        );
      const canvas = document.createElement("canvas");
      canvas.width = 480;
      canvas.height = 270;
      const context = canvas.getContext("2d");
      context.fillStyle = "rebeccapurple";
      context.fillRect(0, 0, canvas.width, canvas.height);
      const stream = canvas.captureStream(20);
      const track = stream.getVideoTracks()[0];
      const paint = setInterval(() => {
        if (track.readyState === "ended") clearInterval(paint);
        else context.fillRect(0, 0, canvas.width, canvas.height);
      }, 100);
      observations.tracks.push(track);
      observations.stopFakeDisplay = () => {
        track.stop();
        track.dispatchEvent(new Event("ended"));
      };
      return stream;
    };
  }, mode);
}

function installSimulatedLocation() {
  let nextId = 0;
  const watches = new Map();
  const cancelled = [];
  window.fakeLocation = { watches, cancelled };
  Object.defineProperty(navigator, "geolocation", {
    value: {
      watchPosition(success, failure) {
        watches.set(++nextId, { success, failure });
        return nextId;
      },
      clearWatch(id) {
        watches.delete(id);
        cancelled.push(id);
      },
    },
  });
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

async function openRoom(host, { files = false } = {}) {
  await onboard(host, "/", "Desktop");
  // Call is calling only, so anything with files or chat starts from Connect.
  await host
    .getByRole("button", {
      name: files ? "Connect Start a live link" : "Call Talk face to face",
    })
    .click();
  await host.getByRole("button", { name: "Create live link" }).click();
  const invitation = host.getByLabel("Invitation link");
  await expect(invitation).toHaveValue(/\/join#/);
  return invitation.inputValue();
}

async function addGuest(host, guest, invite, name) {
  await onboard(guest, invite, name);
  await guest.getByRole("button", { name: "Join session" }).click();
  await host
    .getByRole("button", { name: "Admit", exact: true })
    .click({ timeout: 20000 });
  await expect(guest.getByText("Connected", { exact: true })).toBeVisible({
    timeout: 35000,
  });
}

async function verifyVideo(video) {
  await expect(video).toBeVisible({ timeout: 35000 });
  await expect
    .poll(() => video.evaluate((element) => element.videoWidth), {
      timeout: 20000,
    })
    .toBeGreaterThan(0);
}

test("fake camera, mic and screen move over WebRTC while chat and files remain available", async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);
  const guest = await browser.newPage();
  try {
    await Promise.all([installFakeMedia(page), installFakeMedia(guest)]);
    const invite = await openRoom(page, { files: true });
    await addGuest(page, guest, invite, "Phone");
    await callPanel(page)
      .getByRole("button", { name: "Start video call" })
      .click();
    await expect(
      guest.getByText("Sender invited you to a video call."),
    ).toBeVisible();
    expect(await guest.evaluate(() => window.fakeCallMedia.captureCalls)).toBe(
      0,
    );
    await guest.getByRole("button", { name: "Accept call" }).click();

    await verifyVideo(remote(guest, "Sender", "camera"));
    await verifyVideo(
      callPanel(page).locator(
        '[data-local-streams] [data-source="camera"] video',
      ),
    );
    await verifyVideo(remote(page, "Phone", "camera"));
    await expect
      .poll(
        () =>
          guest.evaluate(async () => {
            const connections = window.fakeCallMedia.connections;
            const seen = await Promise.all(
              connections.map(async (connection) =>
                [...(await connection.getStats()).values()].some(
                  (report) =>
                    report.type === "inbound-rtp" &&
                    report.kind === "audio" &&
                    report.bytesReceived > 0,
                ),
              ),
            );
            return seen.some(Boolean);
          }),
        { timeout: 15000 },
      )
      .toBe(true);
    await callPanel(page)
      .getByRole("button", { name: "Mute microphone", exact: true })
      .click();
    await expect(mutedIcon(guest, "Sender")).toBeVisible();
    await callPanel(page)
      .getByRole("button", { name: "Unmute microphone" })
      .click();
    await expect(mutedIcon(guest, "Sender")).toBeHidden();

    await page
      .getByRole("button", { name: "Share screen", exact: true })
      .click();
    await verifyVideo(remote(guest, "Sender", "screen"));
    await verifyVideo(
      callPanel(page).locator(
        '[data-local-streams] [data-source="screen"] video',
      ),
    );
    expect(await page.evaluate(() => window.fakeCallMedia.displayGesture)).toBe(
      true,
    );
    expect(await page.evaluate(() => window.fakeCallMedia.displayAudio)).toBe(
      true,
    );
    await expect(remote(guest, "Sender", "camera")).toBeVisible();

    await Promise.all(
      [page, guest].map((device) =>
        expect(device.getByText("Messages", { exact: true })).toBeVisible(),
      ),
    );
    await page
      .getByLabel("Message", { exact: true })
      .fill("Chat during the call");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(
      guest.getByRole("log").getByText("Chat during the call"),
    ).toBeVisible();
    await page.locator("input[data-source]").setInputFiles({
      name: "during-call.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("file during a call"),
    });
    const download = guest.waitForEvent("download");
    await guest.getByRole("button", { name: "Accept for download" }).click();
    expect(await readFile(await (await download).path(), "utf8")).toBe(
      "file during a call",
    );

    await page.evaluate(() => window.fakeCallMedia.stopFakeDisplay());
    await expect(remote(guest, "Sender", "screen")).toBeHidden();
    await expect(remote(guest, "Sender", "camera")).toBeVisible();
    await guest.getByRole("button", { name: "End call" }).click();
    await expect(page.getByRole("button", { name: "End call" })).toBeHidden();
    for (const device of [page, guest]) {
      await expect
        .poll(() =>
          device.evaluate(() =>
            window.fakeCallMedia.tracks.every(
              (track) => track.readyState === "ended",
            ),
          ),
        )
        .toBe(true);
      await expect(
        device.getByRole("log").getByText("Chat during the call"),
      ).toBeVisible();
    }
  } finally {
    await guest.close();
  }
});

test("fake permission denial keeps the other approved devices in a four-participant mesh", async ({
  page,
  browser,
}) => {
  test.setTimeout(150000);
  const guests = await Promise.all(
    ["deny", "normal", "normal"].map(async (mode) => {
      const guest = await browser.newPage();
      await installFakeMedia(guest, mode);
      return guest;
    }),
  );
  const [denied, tablet, laptop] = guests;
  try {
    await installFakeMedia(page);
    const invite = await openRoom(page);
    for (const [guest, name] of [
      [denied, "Phone"],
      [tablet, "Tablet"],
      [laptop, "Laptop"],
    ])
      await addGuest(page, guest, invite, name);

    for (const name of ["Phone", "Tablet", "Laptop"])
      await callPanel(page)
        .getByRole("checkbox", { name, exact: true })
        .check();
    await page.getByRole("button", { name: "Start video call" }).click();
    for (const guest of guests) {
      await expect(
        guest.getByText(/invited you to a group video call/),
      ).toBeVisible();
      await guest.getByRole("button", { name: "Accept call" }).click();
    }
    await expect(
      callPanel(denied).getByText(/permission was denied/),
    ).toBeVisible();
    await verifyVideo(remote(denied, "Tablet", "camera"));
    await verifyVideo(remote(tablet, "Laptop", "camera"));
    await verifyVideo(remote(laptop, "Tablet", "camera"));
    await expect(mutedIcon(laptop, "Phone")).toBeVisible();
    await denied
      .getByRole("button", { name: "Share screen", exact: true })
      .click();
    await expect(
      callPanel(denied).getByText(/Screen sharing was denied or canceled/),
    ).toBeVisible();
    await expect(remote(tablet, "Phone", "screen")).toBeHidden();
    await denied.getByRole("button", { name: "End call" }).click();
    await expect(mutedIcon(tablet, "Phone")).toBeHidden();
    await expect(remote(tablet, "Laptop", "camera")).toBeVisible();
    await page.getByRole("button", { name: "Stop session" }).click();
    for (const guest of guests)
      await expect(callPanel(guest)).toBeHidden({ timeout: 35000 });
  } finally {
    await Promise.all(guests.map((guest) => guest.close()));
  }
});

test("repeated teardown closes WebRTC and clears fake capture and simulated location", async ({
  page,
  browser,
}) => {
  test.setTimeout(150000);
  const guest = await browser.newPage();
  try {
    await Promise.all([
      installFakeMedia(page),
      installFakeMedia(guest),
      page.addInitScript(installSimulatedLocation),
    ]);
    await onboard(page, "/", "Desktop");
    for (const cycle of [1, 2]) {
      await page
        .getByRole("button", { name: "Connect Start a live link" })
        .click();
      await page.getByRole("button", { name: "Create live link" }).click();
      const invitation = page.getByLabel("Invitation link");
      await expect(invitation).toHaveValue(/\/join#/);
      if (cycle === 1)
        await onboard(guest, await invitation.inputValue(), "Phone");
      else {
        // The guest is still on /join, so a link that differs only by fragment
        // would not reload the page. Reload to load the new invitation.
        await guest.goto(await invitation.inputValue());
        await guest.reload();
      }
      await guest.getByRole("button", { name: "Join session" }).click();
      await page
        .getByRole("button", { name: "More options" })
        .click({ timeout: 20000 });
      const permission = page
        .getByRole("group", { name: /wants to join/ })
        .getByLabel("Allow location sharing");
      await expect(permission).toBeVisible();
      await expect(permission).not.toBeChecked();
      await permission.check();
      await page
        .getByRole("button", { name: "Admit", exact: true })
        .click({ timeout: 20000 });
      for (const device of [page, guest]) {
        await device
          .getByText("Messages", { exact: true })
          .waitFor({ state: "visible", timeout: 35000 });
        await expect(
          device.locator(".room-history li, [data-locations] li"),
        ).toHaveCount(0);
      }

      await page
        .getByLabel("To", { exact: true })
        .selectOption({ label: "Phone" });
      expect(await page.evaluate(() => window.fakeLocation.watches.size)).toBe(
        0,
      );
      await page
        .getByRole("button", { name: "Share location", exact: true })
        .click();
      await page.evaluate((cycle) => {
        const watch = window.fakeLocation.watches.get(cycle);
        window.fakeLocation.lastSuccess = watch.success;
        watch.success({
          coords: { latitude: cycle, longitude: 2, accuracy: 3 },
          timestamp: Date.now(),
        });
      }, cycle);
      const locations = guest.getByRole("list", { name: "Shared locations" });
      await expect(locations).toContainText(
        `${cycle}.000000, 2.000000 · accuracy 3 m`,
      );
      await page
        .getByLabel("To", { exact: true })
        .selectOption({ label: "Phone" });
      await page
        .getByLabel("Message", { exact: true })
        .fill(`Test session ${cycle}`);
      await page.getByRole("button", { name: "Send message" }).click();
      await expect(
        guest.getByRole("log").getByText(`Test session ${cycle}`),
      ).toBeVisible();

      await page.getByRole("button", { name: "Start video call" }).click();
      await guest.getByRole("button", { name: "Accept call" }).click();
      await verifyVideo(remote(guest, "Sender", "camera"));
      await page
        .getByRole("button", { name: "Share screen", exact: true })
        .click();
      await verifyVideo(remote(guest, "Sender", "screen"));

      if (cycle === 2) {
        // Simulate unavailable revocation while the peer connection is healthy.
        await page.route(
          "**/api/revoke",
          (route) => route.fulfill({ status: 503 }),
          { times: 1 },
        );
        await page.getByRole("button", { name: "Block device" }).click();
        await expect(page.getByRole("alert")).toContainText(
          "Disconnected locally",
        );
        await expect(invitation).toBeHidden();
        await expect
          .poll(() =>
            page.evaluate(
              () =>
                window.fakeLocation.watches.size === 0 &&
                window.fakeCallMedia.tracks.every(
                  (track) => track.readyState === "ended",
                ) &&
                window.fakeCallMedia.connections.every(
                  (connection) => connection.connectionState === "closed",
                ),
            ),
          )
          .toBe(true);
        await page.getByRole("button", { name: "Block device" }).click();
        await expect(invitation).toBeVisible();
        await expect(guest.getByRole("alert")).toContainText(
          /ended|removed|expired/,
          { timeout: 25000 },
        );
        await expect
          .poll(() => page.evaluate(() => window.fakeLocation.watches.size))
          .toBe(0);
      }
      await page.getByRole("button", { name: "Stop session" }).click();
      await expect(
        page.getByRole("heading", {
          name: /^(Good (morning|afternoon|evening)|Hello), Desktop\.$/,
        }),
      ).toBeVisible();
      await expect(guest.getByRole("alert")).toContainText(
        /ended|removed|expired/,
        { timeout: 25000 },
      );
      for (const device of [page, guest]) {
        await expect(callPanel(device)).toBeHidden();
        await expect(
          device.locator(".room-history li, [data-locations] li"),
        ).toHaveCount(0);
        await expect
          .poll(() =>
            device.evaluate(() => {
              const { tracks, connections, sockets } = window.fakeCallMedia;
              return (
                tracks.length > 0 &&
                connections.length > 0 &&
                sockets.length > 0 &&
                tracks.every((track) => track.readyState === "ended") &&
                connections.every(
                  (connection) => connection.connectionState === "closed",
                ) &&
                sockets.every(
                  (socket) => socket.readyState === WebSocket.CLOSED,
                )
              );
            }),
          )
          .toBe(true);
      }
      expect(await page.evaluate(() => window.fakeLocation.cancelled)).toEqual(
        Array.from({ length: cycle }, (_, index) => index + 1),
      );
      await page.evaluate(() =>
        window.fakeLocation.lastSuccess({
          coords: { latitude: 4, longitude: 5, accuracy: 3 },
          timestamp: Date.now(),
        }),
      );
      await expect(guest.locator("[data-locations] li")).toHaveCount(0);
    }
  } finally {
    await guest.close();
  }
});
