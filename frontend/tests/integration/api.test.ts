import { describe, expect, it } from 'vitest';
import { http as handlers, HttpResponse } from 'msw';
import { z } from 'zod';
import { server } from '../fixtures/server';
import { request } from '../../src/shared/api/client';
import { exactNumberSchema, versionSchema } from '../../src/shared/schemas/contracts';
import { exactAmount } from '../../src/shared/utils/money';
import { deleteProduct, setVisibility } from '../../src/features/products/api/productApi';
import { ApiError } from '../../src/shared/api/errors';
import { ids, product } from '../fixtures/catalog';

describe('HTTP integration', () => {
  it('decodes exact prices and versions from wire JSON', async () => {
    server.use(
      handlers.get(
        '*/api/exact',
        () =>
          new HttpResponse('{"data":{"amount":99999999999999.99,"version":9223372036854775807}}', {
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    );
    await expect(
      request('/exact', z.object({ amount: exactNumberSchema, version: versionSchema })),
    ).resolves.toEqual({ amount: '99999999999999.99', version: '9223372036854775807' });
  });
  it('sends exact numeric JSON literals', async () => {
    let raw = '';
    server.use(
      handlers.post('*/api/exact', async ({ request: incoming }) => {
        raw = await incoming.text();
        return HttpResponse.json({ data: true });
      }),
    );
    await request('/exact', z.boolean(), {
      method: 'POST',
      body: { amount: exactAmount('99999999999999.99') },
    });
    expect(raw).toBe('{"amount":99999999999999.99}');
  });
  it('handles DELETE 204 without JSON parsing', async () => {
    let version = '';
    server.use(
      handlers.delete('*/api/products/:id', ({ request: incoming }) => {
        version = incoming.headers.get('X-Expected-Version') || '';
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await expect(deleteProduct(ids.product, '9007199254740993')).resolves.toBeUndefined();
    expect(version).toBe('9007199254740993');
  });
  it('reports malformed successful contracts', async () => {
    server.use(handlers.get('*/api/bad', () => HttpResponse.json({ data: [] })));
    await expect(request('/bad', z.object({ name: z.string() }))).rejects.toMatchObject({
      code: 'invalid_response',
      status: 200,
    });
  });
  it('preserves Problem Details field messages', async () => {
    server.use(
      handlers.post('*/api/invalid', () =>
        HttpResponse.json(
          {
            detail: 'The price is invalid.',
            code: 'validation_failed',
            traceId: 'review-trace',
            errors: { amount: ['Use a positive price.'] },
          },
          { status: 400 },
        ),
      ),
    );
    await expect(
      request('/invalid', z.unknown(), { method: 'POST', body: {} }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'validation_failed',
      fields: { amount: ['Use a positive price.'] },
      traceId: 'review-trace',
    });
  });
  it('sends the captured version for visibility changes', async () => {
    let header = '';
    server.use(
      handlers.patch('*/api/products/:id/visibility', ({ request: incoming }) => {
        header = incoming.headers.get('X-Expected-Version') || '';
        return HttpResponse.json({ data: { ...product, version: 2 } });
      }),
    );
    await setVisibility(ids.product, '1', false);
    expect(header).toBe('1');
  });
  it('classifies a lost response as uncertain', async () => {
    server.use(handlers.post('*/api/lost', () => HttpResponse.error()));
    await expect(
      request('/lost', z.unknown(), { method: 'POST', body: {} }),
    ).rejects.toBeInstanceOf(ApiError);
  });
});
