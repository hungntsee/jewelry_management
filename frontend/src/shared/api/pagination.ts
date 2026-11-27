import { ApiError } from './errors';
import type { Page } from '../types/contracts';

export async function collectPages<T>(fetchPage: (cursor?: string) => Promise<Page<T>>) {
  const items: T[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await fetchPage(cursor);
    items.push(...page.items);
    if (!page.hasMore) return items;
    if (!page.nextCursor || seen.has(page.nextCursor))
      throw new ApiError('The server returned an invalid page cursor.', 200, 'invalid_response');
    cursor = page.nextCursor;
    seen.add(cursor);
  } while (cursor);
  return items;
}
