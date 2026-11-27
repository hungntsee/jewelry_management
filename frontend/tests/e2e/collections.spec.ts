import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { seedProduct, removeProduct, savedProduct } from './helpers';

async function createCollection(request: import('@playwright/test').APIRequestContext) {
  const name = `Collection ${randomUUID().slice(0, 8)}`;
  const response = await request.post('/api/collections', { data: { name } });
  expect(response.status()).toBe(201);
  return (await response.json()).data as { id: string; name: string };
}
async function chooseProduct(page: import('@playwright/test').Page, code: string) {
  await page.getByRole('button', { name: 'Add product', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: new RegExp(code) })
    .click();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Add product', exact: true }),
  ).toBeEnabled();
}

test('collection cover preview, creation and direct product navigation', async ({
  page,
  request,
}) => {
  const name = `Bridal edit ${randomUUID().slice(0, 8)}`;
  await page.goto('/manage/collections');
  const cover = new URL('/demo/images/luna-silver-ring.svg', page.url()).href;
  await page.getByRole('button', { name: 'New collection', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name', { exact: true }).fill(name);
  await dialog.getByLabel('Cover image URL', { exact: true }).fill(cover);
  await dialog.getByRole('button', { name: 'Preview image', exact: true }).click();
  await expect(dialog.getByRole('img', { name, exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  const card = page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name, exact: true }) });
  await expect(card.getByRole('img', { name, exact: true })).toHaveAttribute(
    'src',
    /demo\/images\/luna-silver-ring.svg/,
  );
  await card.getByRole('link', { name: 'View products', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const id = page.url().split('/').pop()!;
  const saved = (await (await request.get(`/api/collections/${id}`)).json()).data;
  expect(saved.imageUrl).toBe(cover);
  await expect(
    page.getByRole('heading', { name: 'No matching products', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters', exact: true }).last().click();
  await expect(page.getByLabel('Collection', { exact: true })).toHaveValue(id);
  await expect(page.getByLabel('Collection', { exact: true })).toBeDisabled();
});

test('adding an existing product replaces the collection and preserves product fields', async ({
  page,
  request,
}) => {
  const collection = await createCollection(request);
  const previous = (await (await request.get('/api/collections?limit=100')).json()).data.items.find(
    (item: { id: string }) => item.id !== collection.id,
  );
  const product = await seedProduct(request, 3, {
    collectionIds: [previous.id],
    images: [{ url: 'https://example.com/ring.jpg', altText: 'Ring cover', sortOrder: 7 }],
  });
  try {
    await page.goto(`/manage/collections/${collection.id}`);
    await chooseProduct(page, product.productCode);
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Add product', exact: true })
      .click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(
      page.getByText(product.productCode, { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    const saved = await savedProduct(request, product.id);
    expect(saved.collections.map((item: { id: string }) => item.id)).toEqual([collection.id]);
    expect(saved.name).toBe(product.name);
    expect(saved.category).toEqual(product.category);
    expect(saved.materials).toEqual(product.materials);
    expect(saved.variants).toEqual(product.variants);
    expect(saved.information).toEqual(product.information);
    expect(saved.description).toBe(product.description);
    expect(saved.images.map(({ id: _id, ...image }: { id: string }) => image)).toEqual(
      product.images.map(({ id: _id, ...image }: { id: string }) => image),
    );
    await page.getByRole('button', { name: 'Add product', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: new RegExp(product.productCode) })
      .click();
    await expect(page.getByRole('dialog')).toContainText('Already in this collection.');
    await expect(
      page.getByRole('dialog').getByRole('button', { name: 'Add product', exact: true }),
    ).toBeDisabled();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.getByRole('link', { name: 'New product', exact: true }).click();
    await expect(page.getByRole('checkbox', { name: collection.name, exact: true })).toHaveValue(
      collection.id,
    );
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/manage/collections/${collection.id}$`));
  } finally {
    await removeProduct(request, product.id);
  }
});

test('collection assignment conflicts require explicit reread and retain the selection', async ({
  page,
  request,
}) => {
  const collection = await createCollection(request);
  const product = await seedProduct(request);
  try {
    await page.goto(`/manage/collections/${collection.id}`);
    await chooseProduct(page, product.productCode);
    const changed = await request.patch(`/api/products/${product.id}/visibility`, {
      headers: { 'X-Expected-Version': String(product.version) },
      data: { isVisible: true },
    });
    expect(changed.status()).toBe(200);
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Add product', exact: true })
      .click();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('resource has changed');
    await expect(
      page.getByRole('dialog').getByRole('button', { name: 'Add product', exact: true }),
    ).toBeDisabled();
    await page.getByRole('button', { name: 'Check saved product', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Add product', exact: true })
      .click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const saved = await savedProduct(request, product.id);
    expect(saved.isVisible).toBe(true);
    expect(
      saved.collections.filter((item: { id: string }) => item.id === collection.id),
    ).toHaveLength(1);
  } finally {
    await removeProduct(request, product.id);
  }
});

test('a lost collection assignment response is verified without repeating the write', async ({
  page,
  request,
}) => {
  const collection = await createCollection(request);
  const product = await seedProduct(request);
  let writes = 0;
  try {
    await page.goto(`/manage/collections/${collection.id}`);
    await chooseProduct(page, product.productCode);
    await page.route(`**/api/products/${product.id}`, async (route) => {
      if (route.request().method() !== 'PUT') return route.continue();
      writes++;
      await route.fetch();
      await route.abort('failed');
    });
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Add product', exact: true })
      .click();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('interrupted');
    await page.getByRole('button', { name: 'Check saved product', exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText('Already in this collection.');
    expect(writes).toBe(1);
    expect(
      (await savedProduct(request, product.id)).collections.filter(
        (item: { id: string }) => item.id === collection.id,
      ),
    ).toHaveLength(1);
  } finally {
    await removeProduct(request, product.id);
  }
});

test('new-product drafts survive failed collection refetches', async ({ page, request }) => {
  const collection = await createCollection(request);
  await page.goto(`/manage/products/new?collectionId=${collection.id}`);
  await page.getByLabel('Product name', { exact: true }).fill('Keep this collection product draft');
  await page.route(`**/api/collections/${collection.id}`, (route) =>
    route.fulfill({ status: 503, json: { detail: 'Unavailable' } }),
  );
  await page.evaluate(() => {
    window.dispatchEvent(new Event('offline'));
    window.dispatchEvent(new Event('online'));
  });
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable');
  await expect(page.getByLabel('Product name', { exact: true })).toHaveValue(
    'Keep this collection product draft',
  );
  await expect(page.getByRole('checkbox', { name: collection.name, exact: true })).toHaveValue(
    collection.id,
  );
});

test('collection background failures retain the open product picker', async ({ page, request }) => {
  const collection = await createCollection(request);
  await page.goto(`/manage/collections/${collection.id}`);
  await page.getByRole('button', { name: 'Add product', exact: true }).click();
  await page.route(`**/api/collections/${collection.id}`, (route) =>
    route.fulfill({ status: 503, json: { detail: 'Unavailable' } }),
  );
  await page.evaluate(() => {
    window.dispatchEvent(new Event('offline'));
    window.dispatchEvent(new Event('online'));
  });
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable');
  await expect(
    page.getByRole('dialog', { name: `Add product to ${collection.name}`, exact: true }),
  ).toBeVisible();
});
