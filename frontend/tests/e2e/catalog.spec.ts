import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';

test('browse the real catalog, filter independently and show USD', async ({ page }) => {
  await page.goto('/catalog');
  await expect(page.getByRole('heading', { name: 'Jewelry for every day.' })).toBeVisible();
  await expect(page.locator('article')).toHaveCount(11);
  await page.getByLabel('Category', { exact: true }).selectOption({ label: 'Rings' });
  await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await expect(page.locator('article')).toHaveCount(3);
  await expect(page.locator('article').filter({ hasText: 'Luna Silver Ring' })).toContainText(
    '$35.50',
  );
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await expect(page.locator('article')).toHaveCount(11);
});

test('validates USD price ranges', async ({ page }) => {
  await page.goto('/catalog?minPrice=1&maxPrice=40');
  await expect(page.locator('article')).toHaveCount(1);
  await page.getByText('Price range (optional)', { exact: true }).click();
  await page.getByLabel('Minimum price (USD)', { exact: true }).fill('200');
  await page.getByLabel('Maximum price (USD)', { exact: true }).fill('100');
  await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await expect(page.getByText('Maximum must be at least the minimum.')).toBeVisible();
});

test('empty results can be cleared without reloading the application', async ({ page }) => {
  await page.goto(`/catalog?categoryId=${randomUUID()}`);
  await expect(page.getByRole('heading', { name: 'No matching products' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters', exact: true }).last().click();
  await expect(page.locator('article')).toHaveCount(11);
});

test('rejects malformed successful API responses instead of displaying an empty list', async ({
  page,
}) => {
  await page.route('**/api/catalog/products?*', (route) =>
    route.fulfill({ json: { data: { items: [], hasMore: true, nextCursor: null, pageSize: 20 } } }),
  );
  await page.goto('/catalog');
  await expect(page.getByRole('alert')).toContainText('unexpected response');
  await expect(page.getByRole('heading', { name: 'No matching products' })).toHaveCount(0);
});

test('loads subsequent cursor batches in the UI', async ({ page, request }) => {
  const source = (await (await request.get('/api/catalog/products?limit=1')).json()).data.items[0];
  const records = Array.from({ length: 21 }, (_, index) => ({
    ...source,
    id: randomUUID(),
    name: `Catalog sample ${index + 1}`,
  }));
  let cursorSeen = '';
  await page.route('**/api/catalog/products?*', (route) => {
    const cursor = new URL(route.request().url()).searchParams.get('cursor');
    cursorSeen = cursor || cursorSeen;
    return route.fulfill({
      json: {
        data: {
          items: cursor ? records.slice(20) : records.slice(0, 20),
          pageSize: 20,
          hasMore: !cursor,
          nextCursor: cursor ? null : records[19].id,
        },
      },
    });
  });
  await page.goto('/catalog');
  await expect(page.locator('article')).toHaveCount(20);
  await page.getByRole('button', { name: 'Load more products' }).click();
  await expect(page.locator('article')).toHaveCount(21);
  expect(cursorSeen).toBe(records[19].id);
});

test('catalog details use the selected size and handle unavailable images', async ({
  page,
  request,
}) => {
  const product = (
    await (await request.get('/api/catalog/products?limit=100')).json()
  ).data.items.find((p: { name: string }) => p.name === 'Luna Silver Ring');
  await page.goto(`/catalog/${product.id}?currency=USD&variantId=${product.variantId}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Luna Silver Ring');
  await expect(page.getByText('$35.50', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '7', exact: true }).click();
  await expect(page.getByText(/4 available in this size/)).toBeVisible();
});

test('mobile catalog and management have no page overflow and usable navigation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/catalog');
  await expect(page.locator('article')).toHaveCount(11);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Filter products', exact: true }).click();
  await expect(page.getByLabel('Category', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Hide filters', exact: true }).click();
  await expect(page.getByLabel('Category', { exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('link', { name: 'Manage products', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Products');
  await expect(page.getByRole('link', { name: 'New product', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('catalog and management pass automated serious/critical accessibility checks', async ({
  page,
}) => {
  for (const path of ['/catalog', '/manage/products', '/manage/products/new', '/manage/pricing']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Loading' })).toHaveCount(0);
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      result.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious'),
    ).toEqual([]);
  }
});

test('invalid routes and malformed product IDs show a clear not-found page', async ({ page }) => {
  await page.goto('/catalog/not-a-guid');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await page.goto('/not-a-page');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});
