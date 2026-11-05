import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { api, ApiError, unwrap, type Schemas, type Theme, type User } from "@/lib/api/client";
import { claimGuestPlacement } from "@/lib/placement-api";
import { useClientQuery } from "@/lib/query";

export const meKey = ["me"] as const;

export type Credentials = { username: string; password: string };

/** The signed-in user. A 401 means the session cookie is missing or expired. */
export function useMe() {
  return useClientQuery({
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
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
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

export type MePatch = Schemas["MePatch"];

/**
 * Saves account settings. Optimistic: /me shows the change at once and rolls back on failure.
 * A new daily goal or source of new words changes today's queue, so that is refetched.
 */
export function useUpdateMe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: MePatch) => unwrap(api.PATCH("/me", { body: patch })),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: meKey });
      const before = queryClient.getQueryData<User>(meKey);
      if (before) queryClient.setQueryData<User>(meKey, { ...before, ...(patch as Partial<User>) });
      return { before };
    },
    onError: (_error, _patch, context) => {
      if (context?.before) queryClient.setQueryData(meKey, context.before);
    },
    onSuccess: (user, patch) => {
      queryClient.setQueryData(meKey, user);
      if (patch.daily_goal !== undefined || patch.study_bank !== undefined || patch.study_lesson !== undefined) {
        void queryClient.invalidateQueries({ queryKey: ["study", "queue"] });
        void queryClient.invalidateQueries({ queryKey: ["stats", "overview"] });
      }
    },
  });
}

/** Saves the theme to the account; the caller applies it locally first. */
export function useSaveTheme() {
  const update = useUpdateMe();
  return { ...update, mutate: (theme: Theme) => update.mutate({ theme }) };
}
