// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import { arrowAnswer, digitKey, parseGuestPlacement } from "./placement.ts";

test("arrow keys follow the button positions, mirrored for RTL", () => {
  assert.equal(arrowAnswer("ArrowRight", "rtl"), "yes");
  assert.equal(arrowAnswer("ArrowLeft", "rtl"), "no");
  assert.equal(arrowAnswer("ArrowLeft", "ltr"), "yes");
  assert.equal(arrowAnswer("ArrowRight", "ltr"), "no");
  assert.equal(arrowAnswer("ArrowUp", "rtl"), null);
});

test("digitKey reads Latin and Persian digits", () => {
  assert.equal(digitKey("3"), 3);
  assert.equal(digitKey("۵"), 5);
  assert.equal(digitKey("0"), null);
  assert.equal(digitKey("a"), null);
});

test("parseGuestPlacement rejects junk", () => {
  assert.deepEqual(parseGuestPlacement('{"sessionId":7,"guestToken":"abc"}'), {
    sessionId: 7,
    guestToken: "abc",
  });
  assert.equal(parseGuestPlacement(null), null);
  assert.equal(parseGuestPlacement("{oops"), null);
  assert.equal(parseGuestPlacement('{"sessionId":"7","guestToken":"abc"}'), null);
});
