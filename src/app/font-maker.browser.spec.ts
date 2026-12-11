import { test, expect } from '@playwright/test';

test('the Font Maker glyph stays visible through workspace changes and phone rotation', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL: baseURL ?? 'http://127.0.0.1:4173', isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 } });
  try {
    await page.goto('/');
    await page.getByRole('tab', { name: 'Font Maker', exact: true }).tap();
    const editor = page.frameLocator('iframe[title="Goosnav Font Maker"]');
    await editor.getByRole('button', { name: 'Continue drawing' }).tap();
    await editor.locator('[data-cp="65"]').tap();
    const canvas = editor.locator('.paint-canvas');
    await expect(canvas).toHaveAttribute('data-reference', 'ready');
    for (const size of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(size);
      // The standalone painter has a 192px minimum. Its canvas must fit inside the cropped host.
      await expect.poll(() => canvas.evaluate(node => {
        const bounds = node.getBoundingClientRect(), host = node.parentElement!.getBoundingClientRect();
        return bounds.width >= 192 && bounds.left >= host.left && bounds.right <= host.right + 1 &&
          bounds.top >= host.top && bounds.bottom <= host.bottom + 1;
      })).toBe(true);
    }
    await page.getByRole('tab', { name: 'Image', exact: true }).tap();
    await page.getByRole('tab', { name: 'Font Maker', exact: true }).tap();
    await expect(canvas).toBeVisible();
  } finally {
    await page.close();
  }
});
