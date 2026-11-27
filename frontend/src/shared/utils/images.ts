export function imageSource(value: string | null | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    // Seed images use their API origin; route them through the same-origin proxy.
    if (
      url.pathname.startsWith('/demo/') &&
      ['localhost', '127.0.0.1', '[::1]', 'api'].includes(url.hostname)
    )
      return url.pathname;
    return url.href;
  } catch {
    return undefined;
  }
}
