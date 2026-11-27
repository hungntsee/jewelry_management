import type { z } from 'zod';
import type { collectionSchema, referenceSchema } from '../schemas/contracts';

export type ReferenceValue = z.infer<typeof referenceSchema>;
export type CollectionValue = z.infer<typeof collectionSchema>;
export interface Page<T> {
  items: T[];
  pageSize: number;
  nextCursor: string | null;
  hasMore: boolean;
}
