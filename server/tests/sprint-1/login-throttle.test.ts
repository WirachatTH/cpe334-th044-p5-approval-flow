import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { LoginThrottle, WINDOW_MS } from "../../src/loginThrottle.js";
import { createThrowawaySchema, migrate, type ThrowawaySchema } from "./helpers/db.js";

// TEST-F01-08 / AC-F01-08: the sliding window, with a controlled clock (no waiting). Since F-10 part D the attempts
// are counted in the database.

const T0 = Date.UTC(2026, 10, 15, 12, 0, 0);
const SECOND = 1000;

let schema: ThrowawaySchema;
let throttle: LoginThrottle;

beforeAll(async () => {
  schema = await createThrowawaySchema();
  const migrated = await migrate(schema.url);
  expect(migrated.code, migrated.stderr).toBe(0);
  throttle = new LoginThrottle(schema.prisma);
});
afterAll(async () => {
  await schema?.drop();
});
beforeEach(() => throttle.clear());

async function fail(email: string, now: number) {
  const start = await throttle.beginAttempt(email, now);
  expect(start, `an attempt at ${now - T0} ms must be allowed`).toMatchObject({
    allowed: true,
    attempt: expect.anything(),
  });
  if (start.allowed) await throttle.endAttempt(start.attempt, "failure", now);
}

describe("LoginThrottle", () => {
  it("TEST-F01-08 / AC-F01-08 (a): the oldest failure leaves the window at exactly 15 minutes", async () => {
    for (let i = 0; i < 5; i += 1) await fail("ploy@example.com", T0 + i * SECOND);

    expect((await throttle.beginAttempt("ploy@example.com", T0 + WINDOW_MS - 1)).allowed).toBe(false);
    const atBoundary = await throttle.beginAttempt("ploy@example.com", T0 + WINDOW_MS);
    expect(atBoundary.allowed).toBe(true);
  });

  it("TEST-F01-08 / AC-F01-08 (b): a success clears the count", async () => {
    const email = "mint@example.com";
    for (let i = 0; i < 4; i += 1) await fail(email, T0 + i * SECOND);
    const fifth = await throttle.beginAttempt(email, T0 + 10 * SECOND);
    expect(fifth.allowed).toBe(true);
    if (fifth.allowed) await throttle.endAttempt(fifth.attempt, "success", T0 + 10 * SECOND);

    for (let i = 0; i < 5; i += 1) await fail(email, T0 + (20 + i) * SECOND);
    const sixth = await throttle.beginAttempt(email, T0 + 30 * SECOND);
    expect(sixth.allowed, "the sixth new failure is refused").toBe(false);
  });

  it("TEST-F01-08 / AC-F01-08 (c): an unknown email is throttled exactly like a known one", async () => {
    const email = "nobody@example.com";
    for (let i = 0; i < 5; i += 1) await fail(email, T0 + i * SECOND);
    const refused = await throttle.beginAttempt(email, T0 + 10 * SECOND);
    expect(refused.allowed).toBe(false);
    if (!refused.allowed) expect(refused.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });
});
