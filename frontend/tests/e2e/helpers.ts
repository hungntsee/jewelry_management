import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

export async function seedProduct(
  api: APIRequestContext,
  stock = 0,
  references: {
    categoryId?: string;
    materialId?: string;
    collectionIds?: string[];
    images?: { url: string; altText: string; sortOrder: number }[];
  } = {},
) {
  const categories = await (await api.get('/api/categories?limit=100&activeOnly=true')).json();
  const materials = await (await api.get('/api/materials?limit=100&activeOnly=true')).json();
  const code = `REVIEW-${randomUUID().slice(0, 8).toUpperCase()}`;
  const body = {
    name: 'Review Silver Ring',
    productCode: code,
    description: 'A ring used by the frontend workflow checks.',
    categoryId: references.categoryId || categories.data.items[0].id,
    materialIds: [references.materialId || materials.data.items[0].id],
    collectionIds: references.collectionIds || [],
    information: { finish: 'Polished' },
    images: references.images || [],
    variants: [
      {
        sku: `${code}-6`,
        sizeCode: '6',
        initialQuantity: stock,
        prices: [{ currencyCode: 'USD', priceTypeCode: 'selling', amount: 36 }],
      },
    ],
  };
  const response = await api.post('/api/products', { data: body });
  expect(response.status()).toBe(201);
  return (await response.json()).data;
}
export async function removeProduct(api: APIRequestContext, id: string) {
  const response = await api.get(`/api/products/${id}`);
  if (response.status() === 404) return;
  const product = (await response.json()).data;
  let version = product.version;
  for (const variant of product.variants) {
    if (variant.stockOnHand) {
      const result = await api.post(`/api/products/${id}/stock-adjustments`, {
        headers: { 'X-Expected-Version': String(version), 'Idempotency-Key': randomUUID() },
        data: { variantId: variant.id, delta: -variant.stockOnHand, reason: 'Workflow cleanup' },
      });
      expect(result.ok()).toBeTruthy();
      version++;
    }
  }
  const result = await api.delete(`/api/products/${id}`, {
    headers: { 'X-Expected-Version': String(version) },
  });
  expect([204, 404]).toContain(result.status());
}
export async function savedProduct(api: APIRequestContext, id: string) {
  const response = await api.get(`/api/products/${id}`);
  expect(response.ok()).toBeTruthy();
  return (await response.json()).data;
}
export async function openEditor(page: Page, id: string) {
  await page.goto(`/manage/products/${id}/edit`);
  await expect(page.getByLabel('Product name', { exact: true })).toBeVisible();
}
