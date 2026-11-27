import { test, expect } from '@playwright/test';
import { removeProduct, savedProduct, seedProduct } from './helpers';

test('adjusts stock, filters history and reads a receipt', async ({ page, request }) => {
  const product = await seedProduct(request);
  try {
    await page.goto(`/manage/products/${product.id}/inventory`);
    await page.getByLabel('Quantity', { exact: true }).fill('abc');
    await page.getByLabel('Reason', { exact: true }).fill('New stock received');
    await page.getByRole('button', { name: 'Save adjustment', exact: true }).click();
    await expect(page.getByText('Enter a whole quantity.', { exact: true })).toBeVisible();
    await page.getByLabel('Quantity', { exact: true }).fill('3');
    await page.getByLabel('Reason', { exact: true }).fill('New stock received');
    await page.getByRole('button', { name: 'Save adjustment', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Adjustment confirmed', exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Current stock:', { exact: false })).toContainText('3');
    await expect(page.getByRole('button', { name: 'View receipt', exact: true })).toHaveCount(1);
    await page.getByRole('button', { name: 'View receipt', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Stock receipt' })).toContainText(
      'New stock received',
    );
  } finally {
    await removeProduct(request, product.id);
  }
});

test('refuses negative stock before sending a write', async ({ page, request }) => {
  const product = await seedProduct(request);
  try {
    let writes = 0;
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().includes('stock-adjustments')) writes++;
    });
    await page.goto(`/manage/products/${product.id}/inventory`);
    await page.getByLabel('Adjustment', { exact: true }).selectOption('remove');
    await page.getByLabel('Reason', { exact: true }).fill('Stock correction');
    await page.getByRole('button', { name: 'Save adjustment', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('outside its allowed range');
    expect(writes).toBe(0);
    expect((await savedProduct(request, product.id)).variants[0].stockOnHand).toBe(0);
  } finally {
    await removeProduct(request, product.id);
  }
});

test('recovers an interrupted stock response after reload using the same key and payload', async ({
  page,
  request,
}) => {
  const product = await seedProduct(request);
  try {
    const writes: { key: string | undefined; body: string | null; version: string | undefined }[] =
      [];
    let first = true;
    await page.route(`**/api/products/${product.id}/stock-adjustments`, async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      const headers = route.request().headers();
      writes.push({
        key: headers['idempotency-key'],
        body: route.request().postData(),
        version: headers['x-expected-version'],
      });
      if (first) {
        first = false;
        await route.fetch();
        await route.abort('failed');
      } else await route.continue();
    });
    await page.goto(`/manage/products/${product.id}/inventory`);
    await page.getByLabel('Quantity', { exact: true }).fill('2');
    await page.getByLabel('Reason', { exact: true }).fill('Stock delivery');
    await page.getByRole('button', { name: 'Save adjustment', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Retry same update', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('interrupted');
    expect((await savedProduct(request, product.id)).variants[0].stockOnHand).toBe(2);
    await page.reload();
    await page.getByRole('button', { name: 'Retry same update', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Adjustment confirmed', exact: true }),
    ).toBeVisible();
    expect(writes).toHaveLength(2);
    expect(writes[0]).toEqual(writes[1]);
    expect((await savedProduct(request, product.id)).variants[0].stockOnHand).toBe(2);
    expect(
      await page.evaluate((id) => sessionStorage.getItem(`jewelry.stock.${id}`), product.id),
    ).toBeNull();
  } finally {
    await removeProduct(request, product.id);
  }
});

test('stocked sizes cannot be removed or the product deleted', async ({ page, request }) => {
  const product = await seedProduct(request, 1);
  try {
    await page.goto(`/manage/products/${product.id}`);
    await expect(page.getByRole('button', { name: 'Delete product', exact: true })).toBeDisabled();
    await page.goto(`/manage/products/${product.id}/edit`);
    await expect(page.getByRole('button', { name: 'Remove size 1', exact: true })).toBeDisabled();
    await expect(page.getByText('Change stock from the inventory screen.')).toBeVisible();
  } finally {
    await removeProduct(request, product.id);
  }
});

test('concurrent stock updates require an explicit refresh and preserve inputs', async ({
  page,
  request,
}) => {
  const product = await seedProduct(request);
  try {
    await page.goto(`/manage/products/${product.id}/inventory`);
    await page.getByLabel('Reason', { exact: true }).fill('Manual stock review');
    await request.post(`/api/products/${product.id}/stock-adjustments`, {
      headers: { 'X-Expected-Version': '1', 'Idempotency-Key': crypto.randomUUID() },
      data: { variantId: product.variants[0].id, delta: 1, reason: 'Concurrent delivery' },
    });
    await page.getByRole('button', { name: 'Save adjustment', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('resource has changed');
    await expect(page.getByLabel('Reason', { exact: true })).toHaveValue('Manual stock review');
    await page.getByRole('button', { name: 'Review latest stock', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Refresh stock', exact: true })
      .click();
    await expect(page.getByText('Current stock:', { exact: false })).toContainText('1');
    await page.getByRole('button', { name: 'Save adjustment', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Adjustment confirmed', exact: true }),
    ).toBeVisible();
    expect((await savedProduct(request, product.id)).variants[0].stockOnHand).toBe(2);
  } finally {
    await removeProduct(request, product.id);
  }
});

test('background stock refresh failures explain the disabled form and preserve inputs', async ({
  page,
  request,
}) => {
  const product = await seedProduct(request);
  let unavailable = true;
  try {
    await page.goto(`/manage/products/${product.id}/inventory`);
    await page.getByLabel('Quantity', { exact: true }).fill('4');
    await page.getByLabel('Reason', { exact: true }).fill('Delivery being reviewed');
    await page.route(`**/api/products/${product.id}`, (route) =>
      unavailable
        ? route.fulfill({ status: 503, json: { detail: 'Unavailable' } })
        : route.continue(),
    );
    await page.evaluate(() => {
      window.dispatchEvent(new Event('offline'));
      window.dispatchEvent(new Event('online'));
    });
    await expect(page.getByRole('alert')).toContainText('temporarily unavailable');
    await expect(page.getByRole('button', { name: 'Save adjustment', exact: true })).toBeDisabled();
    await expect(page.getByLabel('Quantity', { exact: true })).toHaveValue('4');
    await expect(page.getByLabel('Reason', { exact: true })).toHaveValue('Delivery being reviewed');
    await page.getByRole('button', { name: 'Review latest stock', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Refresh stock', exact: true })
      .click();
    await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
    await expect(
      page.getByText('Refresh current stock before starting another adjustment.', { exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
    await expect(page.getByText('The stock update is saved.', { exact: false })).toHaveCount(0);
    unavailable = false;
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Save adjustment', exact: true })).toBeEnabled();
    await expect(page.getByLabel('Quantity', { exact: true })).toHaveValue('4');
    await expect(page.getByLabel('Reason', { exact: true })).toHaveValue('Delivery being reviewed');
    expect((await savedProduct(request, product.id)).variants[0].stockOnHand).toBe(0);
  } finally {
    await removeProduct(request, product.id);
  }
});
