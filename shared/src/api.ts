import type { Role } from "./enums.js";

/** Standard success envelope for all API responses. */
export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

/** Standard error envelope for all API responses. */
export interface ApiError {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

/** Payload carried in the access token. */
export interface JwtPayload {
  userId: string;
  role: Role;
  verified: boolean;
}
