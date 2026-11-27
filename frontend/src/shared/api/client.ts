import axios from 'axios';
import { parse, stringify } from 'lossless-json';
import { z } from 'zod';
import { ApiError } from './errors';

export const http = axios.create({
  baseURL: '/api',
  timeout: 20000,
  headers: { Accept: 'application/json' },
  transformRequest: [(data) => (data === undefined ? undefined : stringify(data))],
  transformResponse: [
    (raw: string) => {
      if (!raw) return undefined;
      try {
        return parse(raw);
      } catch {
        throw new ApiError('The server returned an unreadable response.', 0, 'invalid_response');
      }
    },
  ],
});

const problemSchema = z.object({
  detail: z.string().optional(),
  code: z.string().optional(),
  traceId: z.string().optional(),
  errors: z.record(z.string(), z.array(z.string())).optional(),
});

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  params?: Record<string, unknown>;
  signal?: AbortSignal;
  version?: string;
  key?: string;
}

export async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  options: RequestOptions = {},
): Promise<T> {
  try {
    const response = await http.request({
      url: path,
      method: options.method || 'GET',
      params: options.params,
      signal: options.signal,
      data: options.body,
      headers: {
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(options.version ? { 'X-Expected-Version': options.version } : {}),
        ...(options.key ? { 'Idempotency-Key': options.key } : {}),
      },
    });
    const raw = response.status === 204 ? undefined : response.data?.data;
    const result = schema.safeParse(raw);
    if (!result.success)
      throw new ApiError(
        'The server returned an unexpected response. Refresh before continuing.',
        response.status,
        'invalid_response',
      );
    return result.data;
  } catch (error) {
    if (error instanceof ApiError || axios.isCancel(error)) throw error;
    if (axios.isAxiosError(error)) {
      const status = error.response?.status || 0;
      const problem = problemSchema.safeParse(error.response?.data);
      const detail = problem.success ? problem.data : undefined;
      const message =
        status >= 500
          ? 'The service is temporarily unavailable. Try again shortly.'
          : detail?.detail ||
            (status === 0
              ? 'The request was interrupted. Check your connection.'
              : 'The request could not be completed.');
      throw new ApiError(message, status, detail?.code, detail?.errors, detail?.traceId);
    }
    throw new ApiError('The request could not be completed.', 0, 'network_error');
  }
}

export function shouldRetryRead(count: number, error: unknown) {
  return (
    count < 1 &&
    error instanceof ApiError &&
    error.code !== 'invalid_response' &&
    (error.status === 0 || error.status >= 500)
  );
}
