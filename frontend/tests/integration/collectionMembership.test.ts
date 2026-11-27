import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { parse, stringify } from 'lossless-json';
import { server } from '../fixtures/server';
import { ids, product } from '../fixtures/catalog';
import { addProductToCollection } from '../../src/features/products/api/productApi';

describe('collection membership', () => {
  it('changes only membership and preserves exact prices, version, attributes and image order', async () => {
    const baseline = structuredClone(product);
    baseline.version = '9223372036854775806';
    baseline.variants[0].prices[0].amount = '99999999999999.99';
    baseline.information = parse('{"serial":9007199254740993,"finish":"Polished"}') as Record<
      string,
      unknown
    >;
    baseline.images = [
      { id: ids.adjustment, url: 'https://example.com/a.jpg', altText: 'Cover', sortOrder: 7 },
    ];
    let body = '';
    let version = '';
    server.use(
      http.put('*/api/products/:id', async ({ request }) => {
        body = await request.text();
        version = request.headers.get('X-Expected-Version') || '';
        const saved = { ...baseline, collections: [{ id: ids.collection, name: 'Bridal' }] };
        return new HttpResponse(stringify({ data: { ...saved, version: parse(saved.version) } }), {
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );
    await addProductToCollection(baseline, ids.collection);
    const payload = parse(body) as Record<string, unknown>;
    expect(version).toBe(baseline.version);
    expect(body).toContain('99999999999999.99');
    expect(body).toContain('9007199254740993');
    expect(body).not.toContain('stockOnHand');
    expect(body).not.toContain('initialQuantity');
    expect(payload.collectionIds).toEqual([ids.collection]);
    expect(body).toContain('"sortOrder":7');
    expect(payload.name).toBe(baseline.name);
  });
  it('does not write duplicate assignments', async () => {
    const baseline = { ...product, collections: [{ id: ids.collection, name: 'Bridal' }] };
    expect(await addProductToCollection(baseline, ids.collection)).toBe(baseline);
  });
  it('replaces an existing collection without retaining a second assignment', async () => {
    const baseline = { ...product, collections: [{ id: ids.category, name: 'Previous' }] };
    let idsSent: unknown;
    server.use(
      http.put('*/api/products/:id', async ({ request }) => {
        idsSent = ((await request.json()) as { collectionIds: string[] }).collectionIds;
        const saved = { ...baseline, collections: [{ id: ids.collection, name: 'Bridal' }] };
        return new HttpResponse(stringify({ data: { ...saved, version: parse(saved.version) } }), {
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );
    await addProductToCollection(baseline, ids.collection);
    expect(idsSent).toEqual([ids.collection]);
  });
});
