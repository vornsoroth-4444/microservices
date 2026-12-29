import { test, expect } from "@playwright/test";

test.use({
  baseURL: process.env.FRONTEND_URL || "http://localhost:5173",
  channel: process.env.CHROME_CHANNEL || undefined,
});

test("shop opens only after IAM authentication and closes on logout or expiry", async ({ page }) => {
  let expired = false;
  let productsRequested = 0;
  await page.route("**/api/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/api/auth/login") {
      if (request.postDataJSON().password === "incorrect") {
        return route.fulfill({ status: 401, json: { detail: "Incorrect username or password" } });
      }
      expect(request.postDataJSON()).toEqual({ username: "buyer", password: "sample" });
      return route.fulfill({ json: { accessToken: "session" } });
    }
    expect(request.headers().authorization).toBe("Bearer session");
    if (expired) return route.fulfill({ status: 401, json: { detail: "Please sign in again" } });
    if (path === "/api/customers/me") {
      return route.fulfill({ json: { username: "buyer", email: "buyer@example.org" } });
    }
    if (path === "/api/products") {
      productsRequested++;
      return route.fulfill({ json: [{ id: "test", name: "Tote", sku: "tote", price: 28, quantity: 1 }] });
    }
    return route.abort();
  });

  await page.goto("/#shop", { waitUntil: "domcontentloaded" });
  const signIn = page.getByRole("button", { name: "Sign in" });
  const add = page.getByText("Add to bag");
  await expect(signIn).toBeVisible();
  await expect(add).toHaveCount(0);
  await page.locator("#username").fill("buyer");
  await page.locator("#password").fill("incorrect");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.locator("#password")).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await signIn.click();
  await expect(page.getByRole("alert")).toContainText("Incorrect");
  expect(productsRequested).toBe(0);

  await page.locator("#password").fill("sample");
  await page.getByLabel("Remember my username").check();
  await signIn.click();
  await add.click();
  await page.goto("/#admin");
  await expect(page.getByRole("link", { name: "Manage products" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Products" })).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(add).toBeVisible();
  await page.getByRole("button", { name: /Sign out/ }).click();
  await expect(signIn).toBeVisible();
  await expect(page.locator("#username")).toHaveValue("buyer");
  await expect(page.locator("#password")).toHaveValue("");
  expect(await page.evaluate(() => sessionStorage.getItem("accessToken"))).toBeNull();
  await page.locator("#password").fill("sample");
  await signIn.click();
  await expect(add).toBeVisible();
  expired = true;
  await page.getByText("Payments", { exact: true }).click();
  await expect(signIn).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("expired");
  await expect(add).toHaveCount(0);
});
