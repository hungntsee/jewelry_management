import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { openEditor, removeProduct, seedProduct } from './helpers';

test('category create, read, rename, deactivate, reactivate and delete', async ({ page }) => {
  const name = `Workshop categories ${randomUUID().slice(0, 8)}`;
  await page.goto('/manage/categories');
  await page.getByRole('button', { name: 'New category', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill(name);
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  const row = page.locator('li').filter({ hasText: name });
  await expect(row).toContainText('Active');
  await row.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill(`${name} updated`);
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(row).toContainText(`${name} updated`);
  await row.getByRole('button', { name: 'Deactivate', exact: true }).click();
  await expect(row).toContainText('Inactive');
  await row.getByRole('button', { name: 'Activate', exact: true }).click();
  await expect(row).toContainText('Active');
  await row.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(row).toHaveCount(0);
});

test('material writes work and referenced deletion is rejected', async ({ page, request }) => {
  const name = `Workshop alloy ${randomUUID().slice(0, 8)}`;
  let materialId: string | undefined;
  let productId: string | undefined;
  try {
    await page.goto('/manage/materials');
    await page.getByRole('button', { name: 'New material', exact: true }).click();
    await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill(name);
    await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
    const row = page.locator('li').filter({ hasText: name });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Deactivate', exact: true }).click();
    await expect(row).toContainText('Inactive');
    await row.getByRole('button', { name: 'Activate', exact: true }).click();
    await expect(row).toContainText('Active');
    await row.getByRole('button', { name: 'Edit', exact: true }).click();
    await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill(`${name} refined`);
    await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(row).toContainText('refined');
    const list = (await (await request.get('/api/materials?limit=100')).json()).data.items;
    materialId = list.find((item: { name: string }) => item.name === `${name} refined`).id;
    productId = (await seedProduct(request, 0, { materialId })).id;
    await row.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('related records');
  } finally {
    if (productId) await removeProduct(request, productId);
    if (materialId) {
      const response = await request.get(`/api/materials/${materialId}`);
      if (response.ok())
        await request.delete(`/api/materials/${materialId}`, {
          headers: { 'X-Expected-Version': String((await response.json()).data.version) },
        });
    }
  }
});

test('a collection can be created and read from its workspace', async ({ page }) => {
  const name = `Studio collection ${randomUUID().slice(0, 8)}`;
  await page.goto('/manage/collections');
  await page.getByRole('button', { name: 'New collection', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill(name);
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await page
    .locator('article')
    .filter({ hasText: name })
    .getByRole('link', { name: 'View products', exact: true })
    .click();
  await expect(page).toHaveURL(/\/manage\/collections\/[a-f0-9-]+$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add product', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No matching products' })).toBeVisible();
});

test('creating a collection within a product form does not submit the product', async ({
  page,
}) => {
  const name = `Form collection ${randomUUID().slice(0, 8)}`;
  let productWrites = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/products')) productWrites++;
  });
  await page.goto('/manage/products/new');
  await page.getByLabel('Product name', { exact: true }).fill('Draft product still in progress');
  await page.getByRole('button', { name: 'New collection', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill(name);
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByLabel('Product name', { exact: true })).toHaveValue(
    'Draft product still in progress',
  );
  await expect(
    page.getByRole('combobox', { name: 'Collection', exact: true }).locator('option:checked'),
  ).toHaveText(name);
  expect(productWrites).toBe(0);
});

test('existing inactive assignments are retained while new assignments omit inactive options', async ({
  page,
  request,
}) => {
  const suffix = randomUUID().slice(0, 8);
  const category = (
    await (
      await request.post('/api/categories', { data: { name: `Retained category ${suffix}` } })
    ).json()
  ).data;
  const material = (
    await (
      await request.post('/api/materials', { data: { name: `Retained material ${suffix}` } })
    ).json()
  ).data;
  const product = await seedProduct(request, 0, {
    categoryId: category.id,
    materialId: material.id,
  });
  try {
    await request.patch(`/api/categories/${category.id}/status`, {
      headers: { 'X-Expected-Version': '1' },
      data: { isActive: false },
    });
    await request.patch(`/api/materials/${material.id}/status`, {
      headers: { 'X-Expected-Version': '1' },
      data: { isActive: false },
    });
    await openEditor(page, product.id);
    await expect(page.getByLabel('Category', { exact: true })).toHaveValue(category.id);
    await expect(page.getByRole('checkbox', { name: new RegExp(material.name) })).toBeChecked();
    await page
      .getByLabel('Description', { exact: true })
      .fill('Retain the current inactive references.');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/manage/products/${product.id}$`));
    await page.goto('/manage/products/new');
    await expect(page.getByRole('option', { name: new RegExp(category.name) })).toHaveCount(0);
    await expect(page.getByRole('checkbox', { name: new RegExp(material.name) })).toHaveCount(0);
  } finally {
    await removeProduct(request, product.id);
    await request.delete(`/api/categories/${category.id}`, {
      headers: { 'X-Expected-Version': '2' },
    });
    await request.delete(`/api/materials/${material.id}`, {
      headers: { 'X-Expected-Version': '2' },
    });
  }
});

test('a pending reference write keeps the dialog open', async ({ page }) => {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started!: () => void;
  const submitted = new Promise<void>((resolve) => {
    started = resolve;
  });
  await page.route('**/api/categories', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    started();
    await wait;
    await route.fulfill({
      status: 400,
      contentType: 'application/problem+json',
      body: JSON.stringify({ title: 'Check the name.', status: 400, code: 'validation_failed' }),
    });
  });
  await page.goto('/manage/categories');
  await page.getByRole('button', { name: 'New category', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Pending category');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await submitted;
  await expect(page.getByRole('button', { name: 'Close dialog', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  release();
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close dialog', exact: true })).toBeEnabled();
  await expect(page.getByRole('dialog').getByLabel('Name', { exact: true })).toHaveValue(
    'Pending category',
  );
});
