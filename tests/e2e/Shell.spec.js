import { expect, skipIntro, test } from "./LocalApp.js";

// The greeting changes with the time of day.
const greeting = (name) =>
  new RegExp(`^(Good (morning|afternoon|evening)|Hello), ${name}\\.$`);

async function onboard(page, name = "Jane") {
  await page.goto("/");
  await skipIntro(page);
  await page.getByRole("textbox", { name: "Display name" }).fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
  // A first visit shows a short celebration before the home screen.
  await page.getByRole("button", { name: "Let’s go" }).click();
}

test("first visit validates a name and saves a local profile", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Hi, I’m Jane." }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.locator(".mascot img").evaluate((image) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "Nice to meet you" }).click();
  await expect(
    page.getByRole("heading", { name: "Sharing, minus the hassle." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "That sounds nice" }).click();
  await expect(
    page.getByRole("heading", { name: "You’re always in charge." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Let’s begin" }).click();
  await expect(
    page.getByRole("heading", { name: "One last thing…" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("alert")).toContainText("Enter a name");
  await page.getByRole("textbox", { name: "Display name" }).fill("  Alex  ");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("heading", { name: "Lovely to meet you, Alex!" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Let’s go" }).click();
  await expect(
    page.getByRole("heading", { name: greeting("Alex") }),
  ).toBeVisible();
  await expect(
    page.getByText("Send files and choose who gets in."),
  ).toBeVisible();
  const profile = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bloop.profile")),
  );
  expect(profile).toMatchObject({
    name: "Alex",
    onboarded: true,
    theme: "system",
  });
  expect(Number.isInteger(profile.avatarSeed)).toBe(true);
  await expect
    .poll(() =>
      page
        .locator("#profile-button img")
        .evaluate((image) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: "Send" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Scan" })).toBeEnabled();
});

for (const [description, stored] of [
  ["malformed JSON", "{"],
  [
    "an invalid avatar",
    JSON.stringify({ name: "Old", onboarded: true, avatarSeed: -1 }),
  ],
  [
    "a blank name",
    JSON.stringify({ name: "   ", onboarded: true, avatarSeed: 1 }),
  ],
]) {
  test(`a profile with ${description} can be replaced and survives reload`, async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(
      (value) => localStorage.setItem("bloop.profile", value),
      stored,
    );
    await onboard(page, "Recovered");
    await page.reload();
    await expect(
      page.getByRole("heading", { name: greeting("Recovered") }),
    ).toBeVisible();
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("bloop.profile")),
    );
    expect(saved.name).toBe("Recovered");
    expect(saved.avatarSeed).toBeGreaterThanOrEqual(0);
    expect(saved.avatarSeed).toBeLessThanOrEqual(4294967295);
  });
}

test("an unknown saved theme falls back to system without losing the profile", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "bloop.profile",
      JSON.stringify({
        name: "Morgan",
        avatarSeed: 2,
        onboarded: true,
        theme: "unknown",
      }),
    );
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: greeting("Morgan") }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "system");
  await page.getByRole("button", { name: "Open profile" }).click();
  await expect(page.getByLabel("System", { exact: true })).toBeChecked();
});

test("reloading a scrubbed invitation cannot reopen the original join form", async ({
  page,
}) => {
  await onboard(page, "Returning");
  const secret = "B".repeat(42) + "A";
  await page.goto("/join#" + "A".repeat(22) + "." + secret);
  const join = page.getByRole("button", { name: "Join session" });
  await expect(join).toBeEnabled();
  await expect(page).toHaveURL(/\/join$/);
  const storage = await page.evaluate(() =>
    JSON.stringify([localStorage, sessionStorage]),
  );
  expect(storage).not.toContain(secret);
  await page.reload();
  await expect(
    page.getByText("This invitation is missing or invalid.", { exact: false }),
  ).toBeVisible();
  await expect(join).toHaveCount(0);
});

test("returning visitors keep their name and avatar", async ({ page }) => {
  await onboard(page);
  const avatar = await page.locator("#profile-button").innerHTML();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: greeting("Jane") }),
  ).toBeVisible();
  expect(await page.locator("#profile-button").innerHTML()).toBe(avatar);
});

test("a visitor can change their avatar and it persists", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "Open profile" }).click();
  await page.getByRole("button", { name: "Change avatar" }).click();
  // Exercise the second row even when the random starting avatar is Avatar 6.
  const current = await page.evaluate(
    () => JSON.parse(localStorage.getItem("bloop.profile")).avatarSeed % 8,
  );
  const index = current === 5 ? 6 : 5;
  const picker = page.locator("#avatar-picker");
  const radios = picker.getByRole("radio");
  await expect(radios).toHaveCount(8);
  await expect(radios.nth(current)).toBeChecked();
  const target = picker.getByRole("radio", {
    name: `Avatar ${index + 1}`,
    exact: true,
  });
  const choice = await picker
    .locator("label img")
    .nth(index)
    .getAttribute("src");
  expect(choice).toBeTruthy();
  const header = page.locator("#profile-button img");
  const preview = page.locator("#profile-avatar img");
  await expect(header).not.toHaveAttribute("src", choice);
  // Let Playwright wait until the expanding panel accepts pointer events.
  await target.check();
  await expect(target).toBeChecked();
  await expect(preview).toHaveAttribute("src", choice);
  await expect(header).toHaveAttribute("src", choice);
  const profile = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bloop.profile")),
  );
  expect(profile.avatarSeed).toBe(index);
  await page.getByRole("button", { name: "Close profile" }).click();
  await expect(page.locator("#profile-dialog")).toBeHidden();
  await page.reload();
  await expect(header).toHaveAttribute("src", choice);
  await page.getByRole("button", { name: "Open profile" }).click();
  await expect(preview).toHaveAttribute("src", choice);
  await page.getByRole("button", { name: "Change avatar" }).click();
  await expect(target).toBeChecked();
});

test("first-time invite keeps its destination in memory and removes the fragment", async ({
  page,
}) => {
  const fragment = "A".repeat(22) + "." + "B".repeat(42) + "A";
  await page.goto("/join#" + fragment);
  await expect(
    page.getByRole("heading", { name: "First, what’s your name?" }),
  ).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  await page.getByRole("textbox", { name: "Display name" }).fill("Visitor");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("heading", { name: "Your invitation" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Join session" }),
  ).toBeEnabled();
  expect(new URL(page.url()).pathname).toBe("/join");
  expect(
    await page.evaluate(() => localStorage.getItem("bloop.profile")),
  ).not.toContain(fragment.split(".")[1]);
});

test("an invalid fragment is scrubbed and cannot become a destination", async ({
  page,
}) => {
  await page.goto("/join#invalid");
  await page.getByRole("textbox", { name: "Display name" }).fill("Visitor");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText("This invitation is missing or invalid.", { exact: false }),
  ).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
});

test("profile editing can be cancelled or saved as literal text", async ({
  page,
}) => {
  await onboard(page);
  await page.getByRole("button", { name: "Open profile" }).click();
  await page.getByRole("button", { name: "Edit name" }).click();
  await page.locator("#edit-input").fill("Ignored");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator("#profile-name")).toHaveText("Jane");
  await page.getByRole("button", { name: "Edit name" }).click();
  await page.locator("#edit-input").fill(" <b>Alex</b> ");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("#profile-name")).toHaveText("<b>Alex</b>");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Open profile" }),
  ).toBeFocused();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: greeting("<b>Alex</b>") }),
  ).toBeVisible();
});

test("appearance preference persists", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "Open profile" }).click();
  await page.getByLabel("Dark", { exact: true }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Open profile" }).click();
  await page.getByLabel("Light", { exact: true }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByLabel("System", { exact: true }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "system");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveCSS(
    "background-color",
    "rgb(19, 18, 26)",
  );
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveCSS(
    "background-color",
    "rgb(245, 239, 255)",
  );
});

test("blocked storage permits a temporary profile", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Blocked", "SecurityError");
      },
    });
  });
  await onboard(page, "Temporary");
  await expect(
    page.getByRole("heading", { name: greeting("Temporary") }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open profile" }).click();
  await expect(
    page.getByText("Your settings are available only for this visit", {
      exact: false,
    }),
  ).toBeVisible();
});

test("tapping Jane shows a line", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "Say hi to Jane" }).click();
  await expect(page.locator(".jane-bubble")).not.toBeEmpty();
});

test("Help follows the sharing steps and searches across topics", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await onboard(page);
  const open = page.getByRole("button", { name: "Help" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Help" });
  await expect(dialog).toBeVisible();
  await expect
    .poll(() => dialog.evaluate((node) => node.clientWidth))
    .toBeGreaterThan(800);
  await expect(
    dialog.getByRole("heading", { name: "Bloop basics" }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: /Next .*Choose an action/ }).click();
  for (const option of ["Send", "Connect", "Call"]) {
    await expect(
      dialog.locator("summary:visible", { hasText: option }),
    ).toBeVisible();
  }
  await dialog.getByRole("navigation").getByText("Link options").click();
  await expect(
    dialog.getByRole("heading", { name: "Link options" }),
  ).toBeFocused();
  const search = dialog.getByRole("searchbox");
  await search.fill("QR image");
  await expect(dialog.getByText("How do I scan a QR code?")).toBeVisible();
  await expect(
    dialog.getByRole("heading", { name: "Fix a problem" }),
  ).toBeVisible();
  await search.fill("local media preview");
  await expect(dialog.locator("summary:visible")).toHaveText([
    "Who sees my local media previews and PDF thumbnails?",
    "Where can I preview my camera and shared screen?",
  ]);
  for (const term of [
    "Let them send me files",
    "Clear inactive partial downloads",
    "Transfer receipts",
    "Export recent messages",
    "OpenStreetMap",
    "Play call media",
    "Connection details",
  ]) {
    await search.fill(term);
    await expect(dialog.locator("summary:visible").first()).toBeVisible();
  }
  await search.fill("zzzzzz");
  await expect(dialog.getByRole("status")).toContainText("No answers found");
  await dialog.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toBeFocused();
  await expect(
    dialog.getByRole("heading", { name: "Link options" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
});

test("Help explains why to use Bloop and the scope of hybrid encryption", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await onboard(page);
  await page.getByRole("button", { name: "Help", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Help" });
  const question = "Why use Bloop instead of other file-sharing apps?";
  await expect(dialog.getByText(question)).toBeVisible();
  const encryption = "What does hybrid encryption protect?";
  const search = dialog.getByRole("searchbox");
  await search.fill("post quantum");
  await expect(dialog.locator("summary:visible")).toHaveText([
    question,
    encryption,
  ]);
  await search.fill("security hybrid");
  await dialog.getByText(encryption).click();
  await expect(dialog.locator("details[open]")).toContainText(
    "experimental and awaits independent review",
  );
  await expect(dialog.locator("details[open]")).toContainText(
    "Calls and screen sharing use standard WebRTC encryption",
  );
  for (const query of [
    "why use Bloop",
    "approval filename",
    "ToffeeShare folder",
  ]) {
    await dialog.getByRole("searchbox").fill(query);
    await expect(dialog.locator("summary:visible")).toHaveText([question]);
  }
  await dialog.getByText(question).click();
  const answer = dialog.locator("details[open]");
  await expect(answer).toContainText("before they see a filename");
  await expect(answer).toContainText("block one device");
  await expect(answer).toContainText("experimental hybrid post-quantum");
  await expect(answer).toContainText("standard WebRTC encryption");
  const table = answer.getByRole("table", { name: "File sharing and calls" });
  await expect(table.getByRole("columnheader")).toHaveText([
    "Feature",
    "Bloop",
    "FilePizza",
    "ToffeeShare",
    "Weblink",
    "Miseshare",
  ]);
  const rows = table.locator("tbody tr");
  await expect(rows).toHaveCount(34);
  const highlights = [
    "Video calls",
    "Voice calls",
    "Live location sharing",
    "Tampering protection (12-emoji check)",
    "Hybrid post-quantum encryption for files and messages",
  ];
  for (const [index, feature] of highlights.entries()) {
    const row = rows.nth(index);
    await expect(row.getByRole("rowheader")).toHaveText(feature);
    await expect(row.getByRole("cell").first()).toHaveText("✓");
  }
  await expect(table.getByRole("cell")).toHaveCount(34 * 5);
  const folder = rows.filter({ hasText: "Send a folder directly" });
  await expect(folder.getByRole("cell")).toHaveText(["✓", "✓", "✕", "✓", "—"]);
  await expect(folder.getByRole("cell", { name: "Not supported" })).toHaveCount(
    1,
  );
  await expect(
    answer.getByRole("region", { name: "Scroll to compare apps" }),
  ).toHaveAttribute("tabindex", "0");
  expect(
    await answer.evaluate((node) => node.scrollWidth <= node.clientWidth),
  ).toBe(true);
});

test("About credits the author and shows the version", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "About" }).click();
  const dialog = page.getByRole("dialog", { name: "About Bloop" });
  await expect(dialog).toBeVisible();
  const author = dialog.getByRole("link", { name: "Joel Jolly" });
  await expect(author).toHaveAttribute("href", "https://joeljolly.vercel.app");
  await expect(dialog).toContainText(/Version: \d{4}\.\d{4}\.\d+/);
  await dialog.getByRole("button", { name: "Close about" }).click();
  await expect(dialog).toBeHidden();
});

test("tampering protection is off by default and explained in Help", async ({
  page,
}) => {
  await onboard(page);
  await page.getByRole("button", { name: "Connect" }).click();
  await page.getByText("More options").click();
  const option = page.getByRole("checkbox", { name: "Tampering protection" });
  await expect(option).not.toBeChecked();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Help" }).click();
  const dialog = page.getByRole("dialog", { name: "Help" });
  const heading = dialog.getByRole("heading", { name: "Tampering protection" });
  await dialog
    .getByRole("navigation")
    .getByText("Tampering protection")
    .click();
  await expect(heading).toBeVisible();
  await dialog.getByText("Why do I see 12 emojis?").click();
  await expect(dialog.getByText(/Each browser independently/)).toBeVisible();
});

test("the footer credits the author and links to the portfolio", async ({
  page,
}) => {
  await page.goto("/");
  const link = page.getByRole("link", { name: "Joel Jolly" });
  await expect(link).toHaveAttribute("href", "https://joeljolly.vercel.app");
  await expect(link).toHaveAttribute("rel", /noopener/);
  await expect(page.locator(".site-footer")).toContainText("Made with love");
});

test("a missing page offers a way home", async ({ page }) => {
  const response = await page.goto("/no/such/page");
  expect(response.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "This page floated away" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Take me home" }).click();
  expect(new URL(page.url()).pathname).toBe("/");
});

test("health endpoint remains available", async ({ page }) => {
  const health = await page.request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: "ok" });
});

for (const width of [320, 768, 1440, 1920]) {
  test(`home fits a ${width}px viewport and profile returns focus`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await onboard(page);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const profile = page.getByRole("button", { name: "Open profile" });
    await profile.click();
    await page.keyboard.press("Escape");
    await expect(profile).toBeFocused();
  });
}

test("each Help answer has its own replayable Jane scene", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await onboard(page);
  const help = page.getByRole("button", { name: "Help", exact: true });
  await help.click();
  const dialog = page.getByRole("dialog", { name: "Help" });
  const answers = dialog.locator("details:visible");
  const topics = dialog.getByRole("navigation").getByRole("button");
  await expect(topics).toHaveCount(10);
  const captions = new Set();
  for (const topic of await topics.all()) {
    await topic.click();
    for (const answer of await answers.all()) {
      const summary = answer.locator("summary");
      await summary.click();
      const scene = answer.locator("figure");
      await expect(scene).toBeVisible();
      await expect(scene.locator("image").first()).toBeAttached();
      captions.add(await scene.locator("figcaption").innerText());
      await expect(
        answer.getByRole("button", { name: "Replay animation" }),
      ).toBeVisible();
      await summary.click();
      await expect(scene).toHaveCount(0);
    }
  }
  expect(captions.size).toBe(55);
  await topics.first().click();
  await dialog.getByText("Do I need an account?").click();
  await expect(dialog.getByText(/saved only in this browser/)).toBeVisible();
  await dialog.getByRole("button", { name: "Replay animation" }).press("Enter");
  await expect
    .poll(() =>
      dialog
        .locator("figure")
        .evaluate((node) =>
          node
            .getAnimations({ subtree: true })
            .some((animation) => animation.playState === "running"),
        ),
    )
    .toBe(true);
  await page.keyboard.press("Escape");
  await expect(help).toBeFocused();
});

test("Help shows a still illustration on narrow screens with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.setViewportSize({ width: 320, height: 640 });
  await onboard(page);
  await page.locator("#help").click();
  const dialog = page.locator("#help-dialog");
  await dialog.getByRole("combobox").selectOption("4");
  await dialog.getByText("What if even one is different?").click();
  const scene = dialog.locator("figure");
  await expect(scene.locator("figcaption")).toContainText("banana");
  await expect(scene.locator("button")).toBeHidden();
  expect(
    await scene.evaluate(
      (node) => node.getAnimations({ subtree: true }).length,
    ),
  ).toBe(0);
  expect(
    await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth),
  ).toBe(true);
});
