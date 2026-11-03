import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { api, ApiError, unwrap, type Theme } from "@/lib/api/client";
import { claimGuestPlacement } from "@/lib/placement-api";

export const meKey = ["me"] as const;

export type Credentials = { username: string; password: string };

/** The signed-in user. A 401 means the session cookie is missing or expired. */
export function useMe() {
  return useQuery({
    queryKey: meKey,
    queryFn: () => unwrap(api.GET("/me")),
    retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
    staleTime: 5 * 60_000,
  });
}

export function isUnauthenticated(error: unknown) {
  return error instanceof ApiError && error.status === 401;
}

/**
 * Only same-site paths are allowed as a post-login target ("/x", never "//evil.com").
 * Read at submit time from the URL, so pages need no useSearchParams/Suspense.
 */
export function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

/** A guest exam claimed by this sign-in; the Today page shows it once. */
export const claimedPlacementKey = ["placement", "claimed"] as const;

function useSignIn(path: "/auth/login" | "/auth/register") {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: async (body: Credentials) => {
      const user = await unwrap(api.POST(path, { body }));
      return { user, claimed: await claimGuestPlacement() };
    },
    onSuccess: ({ user, claimed }) => {
      queryClient.setQueryData(meKey, user);
      if (claimed) queryClient.setQueryData(claimedPlacementKey, claimed);
      router.replace(nextPath());
    },
  });
}

export const useLogin = () => useSignIn("/auth/login");
export const useRegister = () => useSignIn("/auth/register");

/** Clears the cookie on the server, then loads /login (with ?next= when given). */
async function signOut(returnTo?: string) {
  await api.POST("/auth/logout").catch(() => {});
  const query = returnTo ? `?next=${encodeURIComponent(returnTo)}` : "";
  // A full load, not a router push: it drops every cached query and the hidden routes
  // Cache Components keeps alive, so nothing of the previous user stays in memory.
  window.location.replace(`/login${query}`);
}

export function useLogout() {
  return useMutation({ mutationFn: () => signOut() });
}

let expiring = false;

/**
 * Called by the QueryCache for every failed query: a 401 means the cookie exists but the API
 * rejects it (expired, or a reset database). Sign out once and come back here after login.
 */
export function onQueryError(error: unknown) {
  if (!isUnauthenticated(error) || expiring) return;
  expiring = true;
  void signOut(window.location.pathname + window.location.search);
}

/** Saves the theme to the account; the caller applies it locally first. */
export function useSaveTheme() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (theme: Theme) => unwrap(api.PATCH("/me", { body: { theme } })),
    onSuccess: (user) => queryClient.setQueryData(meKey, user),
  });
}
