import createClient from "openapi-fetch";

import { takeEarly } from "../preload-api";
import type { components, paths } from "./schema";

/** Typed client for the FastAPI backend. Same origin: /api is routed by Next (dev) or nginx. */
export const api = createClient<paths>({
  baseUrl: "/api",
  credentials: "same-origin",
  // The first GET of a URL the HTML already requested reuses that response (EarlyApi).
  fetch: (request) => takeEarly(request) ?? globalThis.fetch(request),
});

export type Schemas = components["schemas"];
export type User = Schemas["UserOut"];
export type Theme = User["theme"];

/** A failed API call. `code` is the backend's detail code (username_taken, …) or our own. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly retryAfter?: number,
  ) {
    super(code);
    this.name = "ApiError";
  }
}

type FetchResult<T> = { data?: T; error?: unknown; response: Response };

/** Await an openapi-fetch call and return its data, or throw an ApiError. */
export async function unwrap<T>(request: Promise<FetchResult<T>>): Promise<T> {
  let result: FetchResult<T>;
  try {
    result = await request;
  } catch {
    throw new ApiError(0, "network");
  }
  const { data, error, response } = result;
  if (response.ok) return data as T;

  const detail = (error as { detail?: unknown } | undefined)?.detail;
  const code =
    typeof detail === "string" ? detail : response.status === 422 ? "invalid" : "server";
  const retryAfter = Number(response.headers.get("Retry-After")) || undefined;
  throw new ApiError(response.status, code, retryAfter);
}
