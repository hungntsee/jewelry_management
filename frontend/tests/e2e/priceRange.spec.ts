import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const path of ['/catalog', '/manage/products']) {
  test(`price range supports dragging, keyboard and exact inputs on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.getByText('Price range (optional)', { exact: true }).click();
    const minimum = page.getByRole('slider', { name: 'Minimum price slider' });
    const maximum = page.getByRole('slider', { name: 'Maximum price slider' });
    const minimumInput = page.getByLabel('Minimum price (USD)', { exact: true });
    const maximumInput = page.getByLabel('Maximum price (USD)', { exact: true });

    await minimum.press('ArrowRight');
    await maximum.press('ArrowLeft');
    await expect(minimumInput).toHaveValue('20000');
    await expect(maximumInput).toHaveValue('19980000');
    await expect(page).not.toHaveURL(/minPrice=/);
    await expect(page).not.toHaveURL(/maxPrice=/);

    await minimumInput.fill('');
    const bounds = await maximum.boundingBox();
    expect(bounds).not.toBeNull();
    const track = bounds!;
    await page.mouse.move(track.x + track.width - 22, track.y + track.height / 2);
    await page.mouse.down();
    await page.mouse.move(track.x + 22 + (track.width - 44) * 0.4, track.y + track.height / 2, {
      steps: 10,
    });
    await page.mouse.up();
    const draggedMaximum = Number(await maximumInput.inputValue());
    expect(draggedMaximum).toBeGreaterThanOrEqual(7800000);
    expect(draggedMaximum).toBeLessThanOrEqual(8200000);
    await expect(minimumInput).toHaveValue('');

    await maximumInput.fill('1000000');
    await minimum.press('End');
    await expect(minimumInput).toHaveValue('1000000');
    await minimumInput.fill('0');
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
    await expect(page).toHaveURL(/minPrice=0/);
    await expect(page).toHaveURL(/maxPrice=1000000/);
    await expect(page.getByRole('status').filter({ hasText: 'Loading' })).toHaveCount(0);
    await expect(
      page.getByText('Luna Silver Ring', { exact: true }).filter({ visible: true }),
    ).toBeVisible();

    await page.getByLabel('Currency', { exact: true }).selectOption('USD');
    await expect(minimumInput).toHaveValue('');
    await expect(maximumInput).toHaveValue('');
    await expect(minimum).toHaveAttribute('aria-valuetext', '$0.00');
    await expect(maximum).toHaveAttribute('aria-valuetext', 'No maximum');
    await minimumInput.fill('35.55');
    await maximum.press('Home');
    await expect(maximumInput).toHaveValue('35.55');

    const accessibility = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      accessibility.violations.filter(
        (item) => item.impact === 'serious' || item.impact === 'critical',
      ),
    ).toEqual([]);

    await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
    await expect(minimum).toHaveValue('0');
    await expect(maximum).toHaveValue('1000');
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByRole('button', { name: 'Filter products', exact: true }).click();
    await expect(minimum).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}
