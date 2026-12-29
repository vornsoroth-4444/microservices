import { expect, test } from "@playwright/test";

test.use({
  baseURL: process.env.FRONTEND_URL || "http://localhost:5173",
  channel: process.env.CHROME_CHANNEL || undefined,
});

for (const width of [1280, 375]) {
  test(`admin manages inventory and returns to the shop at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const items = [];
    let conflict = true;
    await page.route("**/api/**", async route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path === "/api/auth/login") return route.fulfill({ json: { accessToken: "admin-session" } });
      expect(request.headers().authorization).toBe("Bearer admin-session");
      if (path === "/api/customers/me") return route.fulfill({ json: { username: "manager", isAdmin: true } });
      if (path === "/api/admin/categories") return route.fulfill({ json: [{ id: 1, name: "Bags" }] });
      if (path === "/api/products") {
        return route.fulfill({ json: items.map(p => ({ ...p, quantity: p.available ? p.quantity : 0 })) });
      }
      if (path === "/api/admin/products" && request.method() === "GET") return route.fulfill({ json: items });
      const form = await new Response(request.postDataBuffer(), {
        headers: { "Content-Type": request.headers()["content-type"] },
      }).formData();
      const fields = JSON.parse(form.get("data"));
      if (request.method() === "POST") {
        expect(fields).toMatchObject({ name: "Trail tote", quantity: 3, categoryId: 1, available: true });
        expect(form.get("photo").name).toBe("lakeside.webp");
        items.push({ ...fields, id: "one", sku: "ecom-1", revision: "42", imageUrl: "/lakeside.webp" });
        return route.fulfill({ status: 201, json: items[0] });
      }
      expect(path).toBe("/api/admin/products/one");
      expect(request.method()).toBe("PUT");
      expect(fields.revision).toBe("42");
      if (conflict) {
        conflict = false;
        return route.fulfill({ status: 409, json: { detail: "This product changed. Reload the catalog." } });
      }
      expect(fields).toMatchObject({ available: false, removeImage: true });
      items[0] = { ...items[0], ...fields, imageUrl: null, revision: "43" };
      return route.fulfill({ json: items[0] });
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.locator("#username").fill("manager");
    await page.locator("#password").fill("sample");
    const button = name => page.getByRole("button", { name });
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    await button("Sign in").click();
    await expect(page).toHaveTitle("Manage products | Fieldnotes");
    await button("Add product").click();
    const editor = page.getByRole("dialog");
    await editor.locator("input[type=file]").setInputFiles("public/lakeside.webp");
    await expect(editor.getByAltText("Product preview")).toBeVisible();
    await editor.getByLabel("Product name").fill("Trail tote");
    await editor.getByLabel("Category").selectOption("1");
    await editor.getByLabel("Price").fill("18.50");
    await editor.getByLabel("Stock quantity").fill("3");
    expect(await editor.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    await button("Create product").click();
    await expect(page.getByRole("status")).toContainText("added");
    expect(await fits()).toBe(true);
    await page.getByRole("searchbox").fill("missing");
    await button("Clear filters").click();
    await page.getByRole("searchbox").fill("ECOM-1");
    await expect(button("Edit Trail tote")).toBeVisible();
    await page.getByRole("link", { name: "View shop" }).click();
    await button("Add to bag").click();
    await page.getByRole("link", { name: "Manage products" }).click();
    await button("Edit Trail tote").click();
    await button("Save changes").click();
    await expect(editor.getByRole("alert")).toContainText("changed");
    await button("Cancel").click();
    await button("Refresh catalog").click();
    await button("Edit Trail tote").click();
    await button("Remove").click();
    await editor.getByRole("checkbox").uncheck();
    await button("Save changes").click();
    await button("Paused").click();
    await expect(page.locator("tbody")).toContainText("Paused");
    await page.getByRole("link", { name: "View shop" }).click();
    await expect(button("Out of stock")).toBeDisabled();
    await expect(page.getByText("Your bag is empty")).toBeVisible();
    expect(await fits()).toBe(true);
  });
}
