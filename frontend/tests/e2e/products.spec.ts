import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { openEditor, removeProduct, savedProduct, seedProduct } from './helpers';

test('creates, edits, shows, hides and deletes a product through the UI', async ({
  page,
  request,
}) => {
  test.setTimeout(60000);
  const code = `UI-${randomUUID().slice(0, 8).toUpperCase()}`;
  let id: string | undefined;
  try {
    await page.goto('/manage/products/new');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(page.getByRole('alert').first()).toBeVisible();
    await page.getByLabel('Product name', { exact: true }).fill('Workshop Silver Ring');
    await page.getByLabel('Product code', { exact: true }).fill(code);
    await page.getByLabel('Category', { exact: true }).selectOption({ label: 'Rings' });
    await page.getByLabel('Sterling Silver', { exact: true }).check();
    await page.getByLabel('Size', { exact: true }).fill('6');
    await page.getByLabel('SKU', { exact: true }).fill(`${code}-6`);
    await page.getByLabel('Selling price · USD', { exact: true }).fill('36.50');
    await page.getByLabel('Initial quantity', { exact: true }).fill('abc');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(
      page.getByText('Use a whole quantity from 0 to 2,147,483,647.', { exact: true }),
    ).toBeVisible();
    await page.getByLabel('Initial quantity', { exact: true }).fill('0');
    await page
      .getByLabel('Additional information (JSON object)', { exact: true })
      .fill('{"serial":9007199254740993,"custom":{"care":"Soft cloth"}}');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(page).toHaveURL(/\/manage\/products\/[a-f0-9-]+$/);
    id = page.url().split('/').pop();
    expect(id).toBeTruthy();
    await expect(page.getByText('Hidden', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Show product', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Hide product', exact: true })).toBeVisible();
    await page.goto(`/catalog/${id}?currency=USD`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Workshop Silver Ring');
    await expect(page.getByText('$36.50', { exact: true })).toBeVisible();
    await openEditor(page, id!);
    await expect(
      page.getByLabel('Additional information (JSON object)', { exact: true }),
    ).toHaveValue(/9007199254740993/);
    await page.getByLabel('Product name', { exact: true }).fill('Workshop Ring Updated');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Workshop Ring Updated');
    await page.getByRole('button', { name: 'Hide product', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Show product', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Delete product', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete product', exact: true })
      .click();
    await expect(page).toHaveURL(/\/manage\/products$/);
    expect((await request.get(`/api/products/${id}`)).status()).toBe(404);
  } finally {
    if (id) await removeProduct(request, id);
  }
});

test('preserves high price values and optional price pairs end-to-end', async ({
  page,
  request,
}) => {
  const product = await seedProduct(request);
  try {
    await openEditor(page, product.id);
    await page.getByLabel('Selling price · USD', { exact: true }).fill('99999999999999.99');
    await page.getByRole('button', { name: 'Add list prices', exact: true }).click();
    await page.getByLabel('List price · USD', { exact: true }).fill('40');
    const body = page.waitForRequest(
      (r) => r.method() === 'PUT' && r.url().endsWith(`/api/products/${product.id}`),
    );
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    expect((await body).postData()).toContain('99999999999999.99');
    await expect(page).toHaveURL(new RegExp(`/manage/products/${product.id}$`));
    await page.getByLabel('Currency', { exact: true }).selectOption('USD');
    await expect(page.getByText('$99,999,999,999,999.99', { exact: true })).toBeVisible();
    await openEditor(page, product.id);
    await expect(page.getByLabel('Selling price · USD', { exact: true })).toHaveValue(
      '99999999999999.99',
    );
    await expect(page.getByLabel('List price · USD', { exact: true })).toHaveValue('40');
  } finally {
    await removeProduct(request, product.id);
  }
});

test('keeps a draft on a two-tab edit conflict and explicitly loads the latest version', async ({
  page,
  context,
  request,
}) => {
  const product = await seedProduct(request);
  const second = await context.newPage();
  try {
    await openEditor(page, product.id);
    await openEditor(second, product.id);
    await page.getByLabel('Product name', { exact: true }).fill('First editor saved');
    await second.getByLabel('Product name', { exact: true }).fill('Second editor draft');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/manage/products/${product.id}$`));
    await second.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(second.getByRole('alert')).toContainText('resource has changed');
    await expect(second.getByLabel('Product name', { exact: true })).toHaveValue(
      'Second editor draft',
    );
    await second.getByRole('button', { name: 'Review latest product', exact: true }).click();
    await second
      .getByRole('dialog')
      .getByRole('button', { name: 'Load latest product', exact: true })
      .click();
    await expect(second.getByLabel('Product name', { exact: true })).toHaveValue(
      'First editor saved',
    );
  } finally {
    await second.close();
    await removeProduct(request, product.id);
  }
});

test('background refresh failures do not unmount an unsaved product draft', async ({
  page,
  request,
}) => {
  const product = await seedProduct(request);
  try {
    await openEditor(page, product.id);
    await page
      .getByLabel('Product name', { exact: true })
      .fill('Draft retained through refresh failure');
    await page.route(`**/api/products/${product.id}`, (route) =>
      route.fulfill({ status: 503, json: { detail: 'Unavailable' } }),
    );
    await page.evaluate(() => {
      window.dispatchEvent(new Event('offline'));
      window.dispatchEvent(new Event('online'));
    });
    await expect(page.getByRole('alert')).toContainText('temporarily unavailable');
    await expect(page.getByLabel('Product name', { exact: true })).toHaveValue(
      'Draft retained through refresh failure',
    );
  } finally {
    await removeProduct(request, product.id);
  }
});

test('warns before leaving a dirty product form', async ({ page, request }) => {
  const product = await seedProduct(request);
  try {
    await openEditor(page, product.id);
    await page.getByLabel('Product name', { exact: true }).fill('Unsaved ring name');
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Leave without saving?' })).toBeVisible();
    await page.getByRole('button', { name: 'Keep editing', exact: true }).click();
    await expect(page.getByLabel('Product name', { exact: true })).toHaveValue('Unsaved ring name');
  } finally {
    await removeProduct(request, product.id);
  }
});

test('does not repeat an unconfirmed product save', async ({ page, request }) => {
  const product = await seedProduct(request);
  try {
    await openEditor(page, product.id);
    await page.getByLabel('Product name', { exact: true }).fill('Save response interrupted');
    let writes = 0;
    await page.route(`**/api/products/${product.id}`, async (route) => {
      if (route.request().method() === 'PUT') {
        writes++;
        await route.fetch();
        await route.abort('failed');
      } else await route.continue();
    });
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(page.getByText('The save was not confirmed.', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save changes', exact: true })).toBeDisabled();
    expect(writes).toBe(1);
    expect((await savedProduct(request, product.id)).name).toBe('Save response interrupted');
  } finally {
    await removeProduct(request, product.id);
  }
});

test('duplicate codes keep the draft editable for correction', async ({ page, request }) => {
  const first = await seedProduct(request);
  const second = await seedProduct(request);
  try {
    await openEditor(page, second.id);
    await page.getByLabel('Product code', { exact: true }).fill(first.productCode);
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('unique value');
    await expect(page.getByRole('button', { name: 'Save changes', exact: true })).toBeEnabled();
    await page.getByLabel('Product code', { exact: true }).fill(second.productCode);
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/manage/products/${second.id}$`));
  } finally {
    await removeProduct(request, first.id);
    await removeProduct(request, second.id);
  }
});
