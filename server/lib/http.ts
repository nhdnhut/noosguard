import type { Context } from 'hono';
import { ZodError, type ZodTypeAny, type z } from 'zod';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const badRequest = (msg: string, details?: unknown) => new ApiError(400, 'invalid_request', msg, details);
export const unauthorized = (msg = 'Authentication required.') => new ApiError(401, 'unauthorized', msg);
export const forbidden = (msg = 'You do not have permission for this action.') => new ApiError(403, 'forbidden', msg);
export const notFound = (msg = 'Not found.') => new ApiError(404, 'not_found', msg);
export const conflict = (msg: string, details?: unknown) => new ApiError(409, 'conflict', msg, details);

export function parse<S extends ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  const res = schema.safeParse(input);
  if (!res.success) throw badRequest('Request body failed validation.', res.error.flatten());
  return res.data;
}

export async function readJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    throw badRequest('Body must be valid JSON.');
  }
}

export function errorResponse(err: unknown, c: Context) {
  if (err instanceof ApiError) {
    return c.json({ error: { code: err.code, message: err.message, details: err.details } }, err.status as 400);
  }
  if (err instanceof ZodError) {
    return c.json({ error: { code: 'invalid_request', message: 'Validation failed.', details: err.flatten() } }, 400);
  }
  console.error('[noosguard] unhandled', err);
  return c.json({ error: { code: 'internal', message: 'Internal server error.' } }, 500);
}
