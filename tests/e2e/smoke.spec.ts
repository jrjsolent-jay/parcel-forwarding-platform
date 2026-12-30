import { expect, test } from "@playwright/test";

test("landing page calculator and core portal routes render cleanly", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Shop the US freely/i }),
  ).toBeVisible();
  await expect(
    page.getByText(/Air Express vs\. Sea Cargo Rate Calculator/i),
  ).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByText(/SUITE-10042/)).toBeVisible();

  await page.goto("/dashboard/storage");
  await expect(page.getByText(/My Storage & Intake Photos/i)).toBeVisible();

  await page.goto("/warehouse/intake");
  await expect(page.getByText(/Warehouse Intake Workbench/i)).toBeVisible();

  await page.goto("/admin");
  await expect(page.getByText(/Admin Operations Console/i)).toBeVisible();
});
