import { api, ApiError, unwrap, type Schemas } from "@/lib/api/client";

import { GUEST_KEY, parseGuestPlacement, type GuestPlacement, type YesNo } from "./placement";

export type PlacementStart = Schemas["PlacementStartOut"];
export type PlacementStep = Schemas["PlacementStep"];
export type PlacementResult = Schemas["PlacementResult"];
export type McQuestion = Schemas["McQuestion"];

/** Starts a session. The cookie decides: signed-in users get no guest_token. */
export const startPlacement = () => unwrap(api.POST("/placement/start"));

/** Stage 1: every yes/no answer in one batch; returns the first MC question (or the result). */
export function sendYesNo(start: PlacementStart, answers: YesNo[]) {
  return unwrap(
    api.POST("/placement/{session_id}/answers", {
      params: { path: { session_id: start.session_id } },
      body: {
        guest_token: start.guest_token,
        answers: start.items.map((item, i) => ({ item_id: item.item_id, answer: answers[i] })),
      },
    }),
  );
}

/** Stage 2: one answer (an option id or "idk"); returns the next question or the result. */
export function sendMc(start: PlacementStart, itemId: number, answer: string) {
  return unwrap(
    api.POST("/placement/{session_id}/answers", {
      params: { path: { session_id: start.session_id } },
      body: { guest_token: start.guest_token, answers: [{ item_id: itemId, answer }] },
    }),
  );
}

// localStorage can throw (private mode, blocked storage); the exam works without it.
export function readGuestPlacement(): GuestPlacement | null {
  try {
    return parseGuestPlacement(localStorage.getItem(GUEST_KEY));
  } catch {
    return null;
  }
}

export function saveGuestPlacement(value: GuestPlacement) {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(value));
  } catch {}
}

function clearGuestPlacement() {
  try {
    localStorage.removeItem(GUEST_KEY);
  } catch {}
}

/**
 * After sign-up or login: attach a finished guest exam to the new account (F2). Never throws,
 * so a failed claim can't block signing in. Kept for a retry only after a network error.
 */
export async function claimGuestPlacement(): Promise<PlacementResult | null> {
  const guest = readGuestPlacement();
  if (!guest) return null;
  try {
    const result = await unwrap(
      api.POST("/placement/{session_id}/claim", {
        params: { path: { session_id: guest.sessionId } },
        body: { guest_token: guest.guestToken },
      }),
    );
    clearGuestPlacement();
    return result;
  } catch (error) {
    if (!(error instanceof ApiError && error.code === "network")) clearGuestPlacement();
    return null;
  }
}
