/* global document, innerWidth */
import process from "node:process";
import console from "node:console";
import { URL } from "node:url";
import { chromium, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
const origin = process.argv[2];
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
    }
    if (width === 1440) {
      await page.mouse.move(245, 300);
      await shot("dots");
      await page.mouse.move(720, 40);
    }
    await page.locator(".workspace .issue").first().click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Status/i })
      .click();
    if (width === 1440 || width === 390) await shot("drawer-" + width);
    await click("Done");
    await expect(page.getByRole("dialog")).toContainText("to Done");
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
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByRole("heading")).toContainText("Sara Patel");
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
  await click("Sign out of all devices");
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
  await expect(page.getByText(email)).toBeVisible();
  expect(errors).toEqual([]);
  console.log("Five responsive widths, demo, auth and recovery passed");
} finally {
  await browser.close();
}
