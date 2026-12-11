import { test, expect } from '@playwright/test';

test('phone character controls leave room to browse glyphs and retain selections', async ({ browser, browserName, baseURL }) => {
  const page = await browser.newPage({ baseURL: baseURL ?? 'http://127.0.0.1:4173', isMobile: true, hasTouch: true, viewport: { width: 393, height: 656 } });
  try {
    await page.goto('/');
    await page.getByRole('tab', { name: 'Font Maker', exact: true }).tap();
    const editor = page.frameLocator('iframe[title="Goosnav Font Maker"]');
    await editor.getByRole('button', { name: 'Continue drawing' }).tap();

    const toggle = editor.getByRole('button', { name: 'Character controls', exact: true });
    const project = editor.getByRole('button', { name: /project & preview/i });
    const search = editor.getByRole('searchbox', { name: 'Search characters' });
    const pack = editor.getByRole('combobox', { name: 'Character pack' });
    const status = editor.getByRole('combobox', { name: 'Character status' });
    const style = editor.getByRole('combobox', { name: 'Font style' });
    const grid = editor.locator('.grid-wrap');
    const firstGlyph = grid.getByRole('button').first();

    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(project).toBeHidden();
    await expect(search).toBeHidden();
    await expect(style).toBeHidden();
    await expect(firstGlyph).toBeInViewport();
    const bounds = (await grid.boundingBox())!;
    if (browserName === 'chromium') {
      const x = bounds.x + bounds.width / 2;
      const y = bounds.y + bounds.height * 0.8;
      const session = await page.context().newCDPSession(page);
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let step = 1; step <= 8; step++) {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove', touchPoints: [{ x, y: y - step * bounds.height * 0.075 }],
        });
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await session.detach();
    } else {
      await grid.getByRole('button').last().scrollIntoViewIfNeeded();
    }
    await expect.poll(() => grid.evaluate(node => node.scrollTop)).toBeGreaterThan(100);
    await expect(firstGlyph).not.toBeInViewport();

    await toggle.tap();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(project).toBeVisible();
    await expect(editor.getByRole('button', { name: '+ Characters', exact: true })).toBeVisible();
    expect(bounds.height - (await grid.boundingBox())!.height).toBeGreaterThan(100);
    await project.tap();
    const fontName = editor.getByLabel('Font name', { exact: true });
    await expect(fontName).toBeEditable();
    await toggle.tap();
    await expect(fontName).toBeHidden();
    await toggle.tap();
    await expect(fontName).toBeVisible();
    await project.tap();
    await editor.getByRole('button', { name: '+ Style', exact: true }).tap();
    await editor.getByRole('button', { name: 'Create style' }).tap();
    await expect(style.locator('option:checked')).toHaveText('Bold');
    const [selectedPack] = await pack.selectOption({ index: 1 });
    await status.selectOption('unfinished');
    const codepoint = await firstGlyph.locator('.unicode').innerText();
    await search.fill(codepoint);
    await expect(grid.getByRole('button')).toHaveCount(1);

    await toggle.tap();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await firstGlyph.tap();
    await editor.getByRole('button', { name: 'Back to characters' }).tap();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.focus();
    await toggle.press('Enter');
    await expect(search).toHaveValue(codepoint);
    await expect(pack).toHaveValue(selectedPack!);
    await expect(status).toHaveValue('unfinished');
    await expect(style.locator('option:checked')).toHaveText('Bold');
    await toggle.press('Space');
    await expect(search).toBeHidden();
  } finally {
    await page.close();
  }
});

test('desktop Font Maker keeps character controls directly accessible', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Font Maker', exact: true }).click();
  const editor = page.frameLocator('iframe[title="Goosnav Font Maker"]');
  await editor.getByRole('button', { name: 'Continue drawing' }).click();
  await expect(editor.getByRole('button', { name: 'Character controls', exact: true })).toBeHidden();
  await expect(editor.getByLabel('Font name', { exact: true })).toBeEditable();
  await expect(editor.getByRole('combobox', { name: 'Font style' })).toBeVisible();
  await editor.getByRole('searchbox', { name: 'Search characters' }).fill('U+0041');
  await expect(editor.locator('.glyph-cell')).toHaveCount(1);
  await expect(editor.locator('[data-cp="65"]')).toBeInViewport();
});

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
