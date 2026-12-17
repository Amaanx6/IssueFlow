/* global document, innerWidth, matchMedia */
import process from "node:process";
import console from "node:console";
import { URL } from "node:url";
import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
const origin = process.argv[2];
await mkdir(new URL("../test-results/", import.meta.url), { recursive: true });
const browser = await chromium.launch({ channel: "chromium" });
try {
  const page = await browser.newPage({ baseURL: origin });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.name));
  const role = (r, name) => page.getByRole(r, { name, exact: true }).first();
  const click = (name) => role("button", name).click();
  const link = (name) => role("link", name).click();
  const shot = async (name, fullPage = false) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(380);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: fileURLToPath(
        new URL("../test-results/" + name + ".png", import.meta.url),
      ),
      fullPage,
    });
  };
  const url = (path) => expect(page).toHaveURL(origin + path);
  const widths = [1440, 1280, 768, 390, 360];
  const size = (width) =>
    page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
  const openAccountNavigation = async () => {
    const desktop = page.getByRole("complementary", { name: "Primary sidebar" });
    const mobile = page.getByRole("complementary", { name: "Mobile navigation" });
    const toggle = page.getByRole("button", { name: "Open navigation", exact: true });
    await expect(desktop.or(toggle).filter({ visible: true })).toBeVisible();
    if (await desktop.isVisible()) return desktop;
    if (!(await mobile.isVisible())) await toggle.click();
    await expect(mobile).toBeVisible();
    return mobile;
  };
  const assertAccount = async (email) => {
    const navigation = await openAccountNavigation();
    await expect(navigation.getByText(email, { exact: true })).toBeVisible();
    const close = navigation.getByRole("button", { name: "Close navigation" });
    if (await close.isVisible()) await close.click();
  };
  const missingApiRoute = await page.request.get(origin + "/api/not-a-route");
  expect(missingApiRoute.status()).toBe(404);
  expect((await missingApiRoute.json()).error.code).toBe("NOT_FOUND");
  for (const width of widths) {
    await size(width);
    await page.goto("/");
    await expect(role("link", "Get started")).toBeVisible();
    await shot("landing-" + width, true);
    if (width === 1440) {
      await link("Explore the product");
      await url("/#product");
      await link("Features");
      await url("/#features");
      await page.fill("input[type=search]", "absent");
      await click("Clear filters");
      await link("Back to top");
      await page.waitForFunction(
        () => document.documentElement.scrollTop === 0,
      );
    }
    if (width < 768) {
      await click("Navigation");
      await page.keyboard.press("Escape");
      await expect(role("button", "Navigation")).toBeFocused();
      const filters = page.locator(".workspace");
      await filters.getByRole("button", { name: "More filters" }).click();
      await expect(
        filters.getByRole("button", { name: "Fewer filters" }),
      ).toHaveAttribute("aria-expanded", "true");
      if (width === 390) await shot("filters-390");
      await filters
        .getByRole("combobox", { name: "Filter by priority" })
        .selectOption("Urgent");
      await expect(filters.locator(".issue")).toHaveCount(1);
      await filters
        .getByRole("combobox", { name: "Filter by assignee" })
        .selectOption("Ravi");
      await expect(filters.locator(".issue")).toHaveCount(0);
      await filters
        .getByRole("combobox", { name: "Filter by assignee" })
        .selectOption("");
      await filters
        .getByRole("combobox", { name: "Filter by priority" })
        .selectOption("");
      await filters.getByRole("button", { name: "Fewer filters" }).click();
    }
    if (width === 1440) {
      const canvas = page.locator(".dots");
      await expect(canvas).toBeVisible();
      expect(await canvas.boundingBox()).toMatchObject({
        x: 0,
        y: 0,
        width: 1440,
        height: 900,
      });
      await page.mouse.move(10, 10);
      await page.waitForTimeout(100);
      const before = await canvas.evaluate((el) => el.toDataURL());
      expect(
        await page.evaluate(
          () => document.elementFromPoint(245, 700)?.closest(".workspace") != null,
        ),
      ).toBe(true);
      await page.mouse.move(245, 700);
      await page.waitForTimeout(120);
      const after = await canvas.evaluate((el) => el.toDataURL());
      expect(after).not.toBe(before);
      await shot("dots");
      await page.mouse.move(720, 40);
    }
    await page.locator(".workspace .issue").first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    const statusButton = dialog.getByRole("button", { name: /Status/i });
    await expect(statusButton).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(
      dialog.getByRole("button", { name: "Close details" }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(statusButton).toBeFocused();
    await statusButton.click();
    await page.keyboard.press("Escape");
    await expect(statusButton).toBeFocused();
    await expect(
      dialog.getByRole("button", { name: "Done", exact: true }),
    ).not.toBeVisible();
    await statusButton.click();
    if (width === 1440 || width === 390) await shot("drawer-" + width);
    await click("Done");
    await expect(dialog).toContainText("to Done");
    await page.keyboard.press("Escape");
    await expect(page.locator(".workspace .issue").first()).toBeFocused();
    await page
      .locator("#product")
      .getByRole("button", { name: "Activity" })
      .click();
    await expect(page.locator(".showcase")).toContainText("raised priority");
    await page
      .locator("#product")
      .getByRole("button", { name: "List", exact: true })
      .click();
    await expect(page.locator(".showcase .issue")).toHaveCount(8);
    await click("Create issue");
    await click("Ravi");
    await click("Mark as done");
    await expect(page.locator(".example")).toContainText("Ravi marked");
    for (const path of ["login", "register"]) {
      await page.goto("/" + path);
      await expect(page.locator("#email")).toBeVisible();
      await shot(path + "-" + width);
    }
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(
    await page.evaluate(() =>
      matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
  ).toBe(true);
  const firstIssue = page.locator(".workspace .issue").first();
  await firstIssue.click();
  const reducedMotionDialog = page.getByRole("dialog");
  await expect(reducedMotionDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(firstIssue).toBeFocused();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const email = "preview@example.org",
    password = randomUUID();
  const fill = async (signup = false, pw = password) => {
    if (signup) await page.fill("#name", "Sara Patel");
    await page.fill("#email", email);
    await page.fill("#password", pw);
    if (signup) await page.fill("#confirm", pw);
  };
  await page.goto("/");
  await link("Get started");
  await url("/register");
  await click("Create account");
  await expect(page.locator("#name")).toBeFocused();
  await fill(true);
  await click("Show password");
  await expect(page.locator("#password")).toHaveAttribute("type", "text");
  await click("Hide password");
  await click("Create account");
  await url("/dashboard");
  await page.reload();
  await assertAccount(email);
  await expect(page.getByRole("region", { name: "Issue counts" })).toBeVisible();
  for (const width of widths) {
    await size(width);
    await shot("dashboard-" + width);
  }
  for (const path of ["/login", "/register"]) {
    await page.goto(path);
    await url("/dashboard");
  }
  await page.goto("/");
  await link("Open dashboard");
  await page.route("**/api/auth/me", (route) => route.abort());
  await page.reload();
  await expect(role("button", "Retry")).toBeVisible();
  await page.unroute("**/api/auth/me");
  await click("Retry");
  const accountNavigation = await openAccountNavigation();
  await accountNavigation.getByRole("button", { name: "Sign out of all devices", exact: true }).click();
  await url("/");
  await page.goto("/dashboard");
  await url("/login");
  await link("Create an account");
  await fill(true);
  await click("Create account");
  await expect(page.getByRole("alert")).toContainText("already");
  await link("Sign in");
  await fill(false, randomUUID());
  await click("Sign in");
  await expect(page.getByRole("alert")).toContainText("incorrect");
  await fill();
  await click("Sign in");
  await url("/dashboard");
  await assertAccount(email);
  // Independent cookie jars exercise the production HTTP stack and private routes.
  const member = await browser.newContext({ baseURL: origin });
  const outsider = await browser.newContext({ baseURL: origin });
  const headers = { Origin: origin, "X-IssueFlow-Request": "1" };
  const register = async (ctx, name) => {
    const email = randomUUID() + "@example.org";
    const response = await ctx.request.post("/api/auth/register", {
      headers, data: { name, email, password: randomUUID() },
    });
    expect(response.status()).toBe(201);
    return { ...(await response.json()).data, email };
  };
  try {
    const teammate = await register(member, "QA Teammate");
    await register(outsider, "QA Outsider");
    const created = await page.request.post("/api/projects", {
      headers, data: { name: "QA Checkout", key: "QA" },
    });
    expect(created.status()).toBe(201);
    const project = (await created.json()).data;
    const projectPath = "/api/projects/" + project.id;
    expect((await page.request.post(projectPath + "/members", {
      headers, data: { email: teammate.email, version: project.version },
    })).status()).toBe(201);
    const issueResponse = await page.request.post(projectPath + "/issues", {
      headers, data: { title: "QA payment retry", assigneeId: teammate.id },
    });
    expect(issueResponse.status()).toBe(201);
    const issue = (await issueResponse.json()).data;
    const issuePath = "/api/issues/" + issue.id;
    const privatePath = "/issues/" + issue.id;
    const memberPage = await member.newPage();
    await memberPage.goto(privatePath);
    await expect(memberPage.getByText(issue.title, { exact: true }).first()).toBeVisible();
    await memberPage.reload();
    await expect(memberPage.getByText(issue.title, { exact: true }).first()).toBeVisible();
    const changed = await member.request.patch(issuePath, {
      headers, data: { version: issue.version, status: "done" },
    });
    expect(changed.status()).toBe(200);
    const stale = await page.request.patch(issuePath, {
      headers, data: { version: issue.version, status: "in_progress" },
    });
    expect(stale.status()).toBe(409);
    const current = await page.request.get(issuePath);
    expect((await current.json()).data.status).toBe("done");
    const denied = await outsider.request.get(issuePath);
    expect(denied.status()).toBe(404);
    expect(await denied.text()).not.toContain(issue.title);
    const outsiderPage = await outsider.newPage();
    await outsiderPage.goto(privatePath);
    await expect(outsiderPage.getByText("Issue unavailable", { exact: true })).toBeVisible();
    expect((await outsider.request.get(projectPath)).status()).toBe(404);
    const summary = await outsider.request.get("/api/dashboard");
    expect(summary.status()).toBe(200);
    const counts = (await summary.json()).data.counts;
    expect(counts.open).toBe(0);
    expect(counts.done).toBe(0);
  } finally {
    await member.close();
    await outsider.close();
  }
  expect(errors).toEqual([]);
  console.log(
    "Responsive, auth, recovery and cross-account checks passed",
  );
} finally {
  await browser.close();
}
