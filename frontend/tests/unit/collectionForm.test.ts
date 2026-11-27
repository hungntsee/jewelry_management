import { describe, it, expect } from 'vitest';
import { collectionInputSchema } from '../../src/features/collections/schemas/collectionSchemas';

describe('collection form', () => {
  it('keeps cover images optional for existing name-only workflows', () => {
    expect(collectionInputSchema.parse({ name: ' Bridal ', imageUrl: '' })).toEqual({
      name: 'Bridal',
      imageUrl: '',
    });
  });
  it('trims a valid cover URL', () => {
    expect(
      collectionInputSchema.parse({ name: 'Bridal', imageUrl: ' https://example.com/bridal.jpg ' })
        .imageUrl,
    ).toBe('https://example.com/bridal.jpg');
  });
  it.each(['ftp://example.com/a.jpg', 'javascript:alert(1)', '/a.jpg'])(
    'rejects unsafe or relative cover %s',
    (imageUrl) => {
      expect(collectionInputSchema.safeParse({ name: 'Bridal', imageUrl }).success).toBe(false);
    },
  );
});
