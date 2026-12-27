import { z } from 'zod';

/**
 * Standardized Cross-Cutting Error Format per PROJECT_PLAN.md Section 2
 */
export const ApiErrorPayloadSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  details: z.record(z.unknown()).optional(),
  retryable: z.boolean(),
});

export type ApiErrorPayload = z.infer<typeof ApiErrorPayloadSchema>;

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'UPSTREAM_AI_UNAVAILABLE'
  | 'UPSTREAM_DATA_STALE'
  | 'INTERNAL_ERROR';

export class PlatformError extends Error {
  public readonly code: ErrorCode | string;
  public readonly status: number;
  public readonly details?: Record<string, unknown>;
  public readonly retryable: boolean;

  constructor(params: {
    code: ErrorCode | string;
    message: string;
    status?: number;
    details?: Record<string, unknown>;
    retryable?: boolean;
  }) {
    super(params.message);
    this.name = 'PlatformError';
    this.code = params.code;
    this.status = params.status ?? 400;
    this.details = params.details;
    this.retryable = params.retryable ?? false;
  }

  toPayload(): ApiErrorPayload {
    return {
      code: this.code,
      message: this.message,
      ...(this.details ? { details: this.details } : {}),
      retryable: this.retryable,
    };
  }
}

export function createApiError(
  code: ErrorCode | string,
  message: string,
  options?: { details?: Record<string, unknown>; retryable?: boolean }
): ApiErrorPayload {
  return {
    code,
    message,
    ...(options?.details ? { details: options.details } : {}),
    retryable: options?.retryable ?? false,
  };
}

export function isApiError(value: unknown): value is ApiErrorPayload {
  return ApiErrorPayloadSchema.safeParse(value).success;
}
