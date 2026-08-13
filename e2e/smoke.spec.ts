import { expect, test } from "@playwright/test";

test("loads the mobile-first classroom shell", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Classroom game theory" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Student/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Teacher/ })).toBeVisible();
});
