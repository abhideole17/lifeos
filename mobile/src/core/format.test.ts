import { test } from "node:test";
import assert from "node:assert/strict";
import { decimal, money, day, range, duration, dateInput } from "./format.ts";
test("money preserves cents above the JavaScript integer precision limit", () => {
  assert.equal(decimal("9007199254740993.91"), "9007199254740993.91");
  assert.equal(
    money("9007199254740993.91", "USD"),
    "$9,00,71,99,25,47,40,993.91",
  );
  assert.equal(decimal("-0.00"), "0.00");
  assert.throws(() => decimal("0", true));
  assert.throws(() => decimal("1.001"));
  assert.throws(() => decimal("1e3"));
  assert.throws(() => decimal("-3", true));
});
test("calendar dates respect timezone boundaries and reject impossible dates", () => {
  const instant = new Date("2026-12-05T20:00:00Z");
  assert.equal(day(instant, "Asia/Kolkata"), "2026-12-06");
  assert.equal(day(instant, "America/New_York"), "2026-12-05");
  assert.throws(() => dateInput("2026-02-30"));
  assert.equal(dateInput("2028-02-29"), "2028-02-29");
  assert.equal(range("week", "Asia/Kolkata").from.length, 10);
});
test("timer display retains elapsed hours and clamps clock artifacts", () => {
  assert.equal(duration(90061), "25:01:01");
  assert.equal(duration(-1), "00:00:00");
});
