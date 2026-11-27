export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status = 0,
    public readonly code = 'network_error',
    public readonly fields: Record<string, string[]> = {},
    public readonly traceId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function isConflict(error: unknown) {
  return (
    error instanceof ApiError &&
    (error.status === 428 ||
      ['version_conflict', 'version_limit', 'concurrent_operation'].includes(error.code))
  );
}

export function isUncertain(error: unknown) {
  return (
    !(error instanceof ApiError) ||
    error.status === 0 ||
    error.status >= 500 ||
    error.code === 'invalid_response'
  );
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'The request could not be completed.';
}
