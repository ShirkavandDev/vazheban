import { useQuery, type QueryKey, type UseQueryOptions, type UseQueryResult } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False while React hydrates server HTML, true on every later render (and on renders that start
 * on the client, e.g. after a client-side navigation). React re-renders once hydration is done.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/**
 * useQuery that looks "pending" during hydration. The server never has API data (the browser
 * holds the session cookie), but a page segment can hydrate after /me or an early GET already
 * answered; rendering that data in the hydration pass is a hydration mismatch (the S11 fix:
 * /dashboard's date line, /settings' form). One render later the real result shows.
 */
export function useClientQuery<
  TQueryFnData = unknown,
  TError = Error,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
>(options: UseQueryOptions<TQueryFnData, TError, TData, TQueryKey>): UseQueryResult<TData, TError> {
  const result = useQuery(options);
  const hydrated = useHydrated();
  if (hydrated || result.status === "pending") return result;
  return {
    ...result,
    data: undefined,
    error: null,
    status: "pending",
    isPending: true,
    isSuccess: false,
    isError: false,
    isLoadingError: false,
    isRefetchError: false,
    isPlaceholderData: false,
    dataUpdatedAt: 0,
  } as UseQueryResult<TData, TError>;
}
