import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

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
    };
    window.fakeCallMedia = observations;
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(options) {
        super(options);
        observations.connections.push(this);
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

async function onboard(page, url, name) {
  await page.goto(url);
  await page.getByLabel("Display name").fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
}

async function openRoom(host, { files = false } = {}) {
  await onboard(host, "/", "Desktop");
  await host.getByRole("button", { name: "Call Talk face to face" }).click();
  if (files) await host.getByLabel("Allow me to send files").check();
  await host.getByRole("button", { name: "Create live link" }).click();
  return host.getByLabel("Invitation link").inputValue();
}

async function addGuest(host, guest, invite, name) {
  await onboard(guest, invite, name);
  await guest.getByRole("button", { name: "Join session" }).click();
  await host
    .getByRole("button", { name: "Approve", exact: true })
    .click({ timeout: 20000 });
  await expect(guest.getByText("Connected ·", { exact: false })).toBeVisible({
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
    await expect(guest.getByText("Sender · Microphone off")).toBeVisible();
    await callPanel(page)
      .getByRole("button", { name: "Unmute microphone" })
      .click();
    await expect(guest.getByText("Sender · Microphone on")).toBeVisible();

    await page
      .getByRole("button", { name: "Share screen", exact: true })
      .click();
    await verifyVideo(remote(guest, "Sender", "screen"));
    expect(await page.evaluate(() => window.fakeCallMedia.displayGesture)).toBe(
      true,
    );
    expect(await page.evaluate(() => window.fakeCallMedia.displayAudio)).toBe(
      false,
    );
    await expect(remote(guest, "Sender", "camera")).toBeVisible();

    await Promise.all(
      [page, guest].map((device) =>
        device.getByText("Messages and requests", { exact: true }).click(),
      ),
    );
    await page
      .getByLabel("Message", { exact: true })
      .fill("Chat during the call");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(
      guest.getByRole("log").getByText("Chat during the call"),
    ).toBeVisible();
    await guest.getByRole("button", { name: "Send request" }).click();
    await page.getByRole("button", { name: "Approve request" }).click();
    await page.locator(".room-requests input[type=file]").setInputFiles({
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
    await expect(laptop.getByText("Phone · Microphone off")).toBeVisible();
    await denied
      .getByRole("button", { name: "Share screen", exact: true })
      .click();
    await expect(
      callPanel(denied).getByText(/Screen sharing was denied or canceled/),
    ).toBeVisible();
    await expect(remote(tablet, "Phone", "screen")).toBeHidden();
    await denied.getByRole("button", { name: "End call" }).click();
    await expect(tablet.getByText("Phone · Microphone off")).toBeHidden();
    await expect(remote(tablet, "Laptop", "camera")).toBeVisible();
    await page.getByRole("button", { name: "Emergency stop session" }).click();
    for (const guest of guests)
      await expect(callPanel(guest)).toBeHidden({ timeout: 35000 });
  } finally {
    await Promise.all(guests.map((guest) => guest.close()));
  }
});
