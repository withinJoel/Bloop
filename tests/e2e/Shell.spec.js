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

test("Help explains each option and closes with Escape", async ({ page }) => {
  await onboard(page);
  const open = page.getByRole("button", { name: "Help" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Help" });
  await expect(dialog).toBeVisible();
  for (const option of ["Send", "Connect", "Call", "Scan"]) {
    const summary = dialog.locator("summary", {
      hasText: new RegExp(`^${option}$`),
    });
    await expect(summary).toBeVisible();
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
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
  await expect(heading).toBeVisible();
  await expect(dialog).toContainText("four emojis");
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

test("Help walks through the home actions without leaving home", async ({
  page,
}) => {
  await onboard(page);
  const help = page.getByRole("button", { name: "Help", exact: true });
  await help.click();
  const dialog = page.getByRole("dialog", { name: "Help" });
  const guide = dialog.getByRole("region", { name: "Learn with Jane" });
  const button = (name) => guide.getByRole("button", { name, exact: true });
  const caption = guide.getByRole("status");
  await expect(caption).toContainText("Pick a file");
  await expect(button("Back")).toBeDisabled();
  await button("Next").click();
  await expect(caption).toContainText("Create live link");
  await button("Back").press("Enter");
  await expect(button("Next")).toBeFocused();
  for (const [topic, lastStep] of [
    ["Send", "download the file"],
    ["Connect", "share files"],
    ["Call", "Accept call"],
    ["Scan", "Join session"],
  ]) {
    await button(topic).click();
    await expect(button(topic)).toHaveAttribute("aria-pressed", "true");
    await expect(caption).toContainText(topic + " · 1 of 3");
    await button("Next").click();
    await button("Next").click();
    await expect(caption).toContainText(lastStep);
    await button("Replay").click();
    await expect(button("Back")).toBeDisabled();
  }
  await dialog.getByText("Do I need an account?").click();
  await expect(dialog.getByText(/saved only in this browser/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(help).toBeFocused();
});

test("Help keeps Scan readable with reduced motion on a narrow screen", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.setViewportSize({ width: 320, height: 640 });
  await onboard(page);
  await page.locator("#help").click();
  const dialog = page.locator("#help-dialog");
  await dialog.getByRole("button", { name: "Scan" }).click();
  await dialog.getByRole("button", { name: "Next" }).click();
  await expect(dialog.getByRole("status")).toContainText("Open invitation");
  await expect(dialog.locator(".guide-scene img")).toHaveCSS(
    "animation-name",
    "none",
  );
  await expect(dialog.locator(".guide-route svg")).toHaveCSS(
    "animation-name",
    "none",
  );
  expect(
    await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth),
  ).toBe(true);
});
