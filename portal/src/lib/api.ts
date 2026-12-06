import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import type { ApiError, AuthSession } from "@qisttech/shared";
import { useAuth } from "./auth-store";

const APP = "portal" as const;

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/v1",
  withCredentials: true, // sends the HttpOnly refresh cookie to /auth/*
});

api.interceptors.request.use((config) => {
  const token = useAuth.getState().session?.accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshing: Promise<AuthSession | null> | null = null;

/** Exchanges the refresh cookie for a new session. Concurrent callers share one request. */
export function refreshSession(): Promise<AuthSession | null> {
  refreshing ??= api
    .post<{ data: AuthSession }>("/auth/refresh", { app: APP })
    .then((res) => res.data.data)
    .catch(() => null)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

const NO_RETRY = ["/auth/login", "/auth/refresh", "/auth/logout", "/auth/signup"];

// On a 401, try one silent refresh and replay the request once.
// The marker is a config property (not a WeakSet) because axios copies config into a new object on replay.
api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as (InternalAxiosRequestConfig & { qtRetried?: boolean }) | undefined;
  if (
    error.response?.status === 401 &&
    config &&
    !config.qtRetried &&
    !NO_RETRY.some((path) => config.url?.startsWith(path))
  ) {
    config.qtRetried = true;
    const session = await refreshSession();
    if (session) {
      useAuth.getState().setSession(session);
      return api(config);
    }
    useAuth.getState().clear();
  }
  throw error;
});

export async function logout() {
  await api.post("/auth/logout", { app: APP }).catch(() => undefined);
  useAuth.getState().clear();
}

/** Unwraps `{ ok: true, data }`. */
export async function unwrap<T>(request: Promise<{ data: { data: T } }>): Promise<T> {
  return (await request).data.data;
}

/** The API's error envelope, if the error came from the API. */
export function apiErrorOf(err: unknown): ApiError["error"] | null {
  if (err instanceof AxiosError && err.response?.data && typeof err.response.data === "object") {
    const body = err.response.data as Partial<ApiError>;
    if (body.ok === false && body.error) return body.error;
  }
  return null;
}

/** A message to show the user for any error. */
export function errorMessage(err: unknown): string {
  const apiError = apiErrorOf(err);
  if (apiError) {
    if (apiError.code === "validation_error" && Array.isArray(apiError.details)) {
      const first = (apiError.details as { message?: string }[])[0]?.message;
      if (first) return first;
    }
    return apiError.message;
  }
  if (err instanceof AxiosError && !err.response) return "Can't reach QistTech right now. Check your connection.";
  return "Something went wrong. Please try again.";
}

/** The form field an API error refers to (409 `details.field`), if any. */
export function errorField(err: unknown): string | null {
  const details = apiErrorOf(err)?.details;
  if (details && typeof details === "object" && "field" in details && typeof details.field === "string") {
    return details.field;
  }
  return null;
}
