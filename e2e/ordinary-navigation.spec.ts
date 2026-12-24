import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const [width, fontSize] of [[390, 16], [900, 32]] as const) {
  test(`keyboard focus follows the lesson shortcuts at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await page.addStyleTag({ content: `html { font-size: ${fontSize}px; }` });
    const lesson = page.getByRole('main');
    await page.getByRole('link', { name: 'Skip to content', exact: true }).press('Enter');
    await expect(page).toHaveURL(/#lesson-content$/);
    await expect(lesson).toBeFocused();
    await page.keyboard.press('Tab');
    await expect.poll(() => lesson.evaluate(element => element.contains(document.activeElement))).toBe(true);

    const exhibits = page.getByRole('navigation', { name: 'Exhibits', exact: true });
    for (const id of ['exhibit-1', 'exhibit-2', 'exhibit-3', 'exhibit-5']) {
      await exhibits.locator(`a[href="#${id}"]`).press('Enter');
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      const region = lesson.locator(`#${id}`);
      await expect(region).toBeFocused();
      await expect(region.getByRole('heading', { level: 2 })).toBeInViewport();
      await page.keyboard.press('Tab');
      await expect.poll(() => region.evaluate(element => element.contains(document.activeElement))).toBe(true);
    }
    const scan = await new AxeBuilder({ page }).include('.exhibit-strip')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(scan.violations).toEqual([]);
  });
}
