import { expect, test } from "@playwright/test";

test("reduced motion keeps the introduction and first project visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const introduction = page.locator("#somos");
  await introduction.scrollIntoViewIfNeeded();
  // Visibility matchers do not consider ancestor opacity: check the painted subtree.
  expect(
    await introduction.evaluate((element) => {
      for (let node: Element | null = element; node; node = node.parentElement) {
        if (getComputedStyle(node).opacity === "0") return false;
      }
      return true;
    })
  ).toBe(true);

  await page.goto("/work/");
  const firstProject = page.locator(".work-card").first();
  await expect(firstProject).toBeVisible();
  await expect(firstProject.locator("..")).toHaveCSS("opacity", "1");
  await firstProject.click();
  await expect(page.locator(".work-hero h1")).toBeVisible();
});

test("homepage leads to work and the mobile menu leads to contact", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("link", { name: "Explora nuestro trabajo" }).click();
  await expect(page).toHaveURL(/#proyectos$/);
  await expect(page.locator("#proyectos")).toBeInViewport();
  await page.locator(".work-card").first().click();
  await expect(page.locator(".work-hero h1")).toBeVisible();

  const menu = page.getByRole("button", { name: /^(Abrir|Cerrar) menú$/ });
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#site-nav a").first()).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(menu).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  await page.locator("#site-nav").getByRole("link", { name: "Contacto" }).click();
  await expect(page).toHaveURL(/\/contact\/$/);
  await expect(page.locator(".contact-links a").first()).toHaveAttribute("href", "mailto:fernanda@plinto.cl");
  await expect(page.locator("body")).not.toHaveClass(/is-menu-open/);
});

test("mobile list view keeps project metadata inside the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/work/");
  await page.getByRole("button", { name: "Vista lista" }).click();
  await expect(page.getByRole("button", { name: "Vista lista" })).toHaveAttribute("aria-pressed", "true");
  for (const card of await page.locator(".work-card").all()) {
    await expect(card.locator(".work-year")).toBeVisible();
    const bounds = await card.locator(".work-meta").boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("project gallery opens with the keyboard and restores focus", async ({ page }) => {
  await page.goto("/work/casa-kddk/");
  const image = page.locator("[data-lightbox-trigger]").first();
  await image.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Vista ampliada de imagen" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("[data-lightbox-image]")).toHaveAttribute("src", /\S+/);
  await dialog.getByRole("button", { name: "Imagen siguiente" }).click();
  await expect(dialog.locator("[data-lightbox-counter]")).toContainText("2");
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(image).toBeFocused();
});
