// BEACON — resizable dock divider browser gate (cop-layout.tsx + dock-resizer.tsx). Desktop projects only:
// the divider is hidden below `lg`, which one test asserts by narrowing the viewport. No screenshot here —
// the pixels at rest are the existing visual baselines' job; this proves the divider WORKS and breaks nothing.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { disableWebGL, waitForTruthPicture } from './helpers.js';

test.describe('dock divider', () => {
  test.beforeEach(async ({ context, page }, testInfo) => {
    test.skip(!testInfo.project.name.startsWith('desktop'), 'desktop projects only');
    await disableWebGL(context);
    await page.goto('/');
    await waitForTruthPicture(page);
  });

  // The map slot is the <main> labelled "Common operating picture map" (the page has another <main> around it).
  const widthOf = async (page: Page, slot: 'panels' | 'map'): Promise<number> =>
    (
      await page
        .getByRole(slot === 'map' ? 'main' : 'complementary', {
          name: slot === 'map' ? 'Common operating picture map' : 'COP panels',
        })
        .boundingBox()
    )?.width ?? 0;
  const noHorizontalScroll = (page: Page) =>
    page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );

  test('keyboard: arrows widen the panels, the map stays at least 320 px, no horizontal scroll', async ({
    page,
  }) => {
    const sep = page.getByRole('separator', { name: 'Resize panels' });
    await expect(sep).toBeVisible();
    await expect(page.getByRole('complementary')).not.toHaveAttribute('style', /.+/);
    const asideBefore = await widthOf(page, 'panels');
    const mapBefore = await widthOf(page, 'map');

    await sep.focus();
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowLeft');
    expect(await widthOf(page, 'panels')).toBeCloseTo(asideBefore + 80, 0);
    const mapAfter = await widthOf(page, 'map');
    expect(mapAfter).toBeLessThan(mapBefore);
    expect(mapAfter).toBeGreaterThanOrEqual(320);

    await page.keyboard.press('End');
    expect(await widthOf(page, 'map')).toBeGreaterThanOrEqual(320);
    expect(await noHorizontalScroll(page)).toBe(true);

    await page.keyboard.press('Enter');
    expect(await widthOf(page, 'panels')).toBeCloseTo(asideBefore, 0);
  });

  test('pointer: dragging toward the map widens the panels; double-click resets', async ({
    page,
  }) => {
    const sep = page.getByRole('separator', { name: 'Resize panels' });
    const asideBefore = await widthOf(page, 'panels');
    const box = await sep.boundingBox();
    if (box === null) throw new Error('separator has no box');
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 120, y, { steps: 6 });
    await page.mouse.up();
    expect(await widthOf(page, 'panels')).toBeCloseTo(asideBefore + 120, 0);
    expect(await widthOf(page, 'map')).toBeGreaterThanOrEqual(320);
    expect(await noHorizontalScroll(page)).toBe(true);

    await sep.dblclick();
    expect(await widthOf(page, 'panels')).toBeCloseTo(asideBefore, 0);
  });

  test('the divider is hidden below the lg breakpoint', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 900 });
    await expect(page.getByRole('separator', { name: 'Resize panels' })).toBeHidden();
  });
});
