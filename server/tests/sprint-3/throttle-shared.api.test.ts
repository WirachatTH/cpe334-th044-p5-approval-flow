import { PrismaClient } from "@prisma/client";
import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { LoginThrottle, WINDOW_MS } from "../../src/loginThrottle.js";
import { PASSWORD, freshUser, startTestApp, type TestApp } from "../sprint-1/helpers/app.js";

// F-10 part D (AC-F10-06, -07, -08, -12): instances of the application on one database count the failed sign-ins
// together, and a restart keeps the count.

// A password check that a test can hold open (AC-F10-12). Every other password is checked as usual.
const HELD = "Held-Wrong-Password-1";
const gate = vi.hoisted(() => ({ reached: () => {}, open: Promise.resolve() }));
vi.mock("../../src/password.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../src/password.js")>();
  return {
    ...real,
    verifyPasswordForLogin: async (password: string, hash: string | null) => {
      if (password === "Held-Wrong-Password-1") {
        gate.reached();
        await gate.open;
      }
      return real.verifyPasswordForLogin(password, hash);
    },
  };
});

let t: TestApp;
let one: Express;
let two: Express;
const clients: PrismaClient[] = [];

// Another instance: its own database client and its own throttle, on the same database.
function instance(): Express {
  const prisma = new PrismaClient({ datasourceUrl: t.config.databaseUrl });
  clients.push(prisma);
  return createApp({ prisma, config: t.config, throttle: new LoginThrottle(prisma) });
}

beforeAll(async () => {
  t = await startTestApp();
  one = t.app;
  two = instance();
});
afterAll(async () => {
  await Promise.all(clients.map((client) => client.$disconnect()));
  await t?.drop();
});
beforeEach(() => t.throttle.clear());

const signIn = (app: Express, email: string, password: string) =>
  request(app).post("/api/auth/login").send({ email, password });
const wrong = (app: Express, email: string) => signIn(app, email, "Wrong-Password-123");
const sessions = (userId: number) => t.prisma.session.count({ where: { userId } });

describe("sign-in count shared between instances", () => {
  it("TEST-F10-06 / AC-F10-06: five failures spread over two instances lock the e-mail on both", async () => {
    const [user, other] = await Promise.all([freshUser(t, "REQUESTER", "shared"), freshUser(t, "REQUESTER", "other")]);
    for (const app of [one, two, one, two, one]) {
      expect((await wrong(app, user.email)).status).toBe(401);
    }

    const sixth = await signIn(two, user.email, PASSWORD);
    expect(sixth.status, sixth.text).toBe(429);
    expect(sixth.body.error.code).toBe("TOO_MANY_ATTEMPTS");
    const retryAfter = Number(sixth.headers["retry-after"]);
    expect(Number.isInteger(retryAfter) && retryAfter >= 1 && retryAfter <= 900, String(retryAfter)).toBe(true);
    expect(await sessions(user.id)).toBe(0);
    expect((await signIn(one, other.email, PASSWORD)).status).toBe(200);
  });

  it("TEST-F10-07 / AC-F10-07: a restart keeps the count, and expired rows of every e-mail are removed", async () => {
    const user = await freshUser(t, "REQUESTER", "restart");
    for (let i = 0; i < 5; i += 1) expect((await wrong(one, user.email)).status).toBe(401);
    // Old rows of an e-mail that never comes back.
    const old = new Date(Date.now() - WINDOW_MS - 60_000);
    await t.prisma.loginAttempt.createMany({
      data: [1, 2, 3].map(() => ({ emailKey: "never.again@example.com", failed: true, attemptedAt: old })),
    });

    const restarted = instance();
    const still = await signIn(restarted, user.email, PASSWORD);
    expect(still.status, still.text).toBe(429);

    // Fifteen minutes later: the times of the failures are moved back.
    await t.prisma.loginAttempt.updateMany({
      where: { emailKey: user.email },
      data: { attemptedAt: new Date(Date.now() - WINDOW_MS) },
    });
    expect((await signIn(restarted, user.email, PASSWORD)).status).toBe(200);
    const expired = await t.prisma.loginAttempt.count({
      where: { attemptedAt: { lte: new Date(Date.now() - WINDOW_MS) } },
    });
    expect(expired).toBe(0);
  });

  it("TEST-F10-08 / AC-F10-08: of twenty simultaneous wrong passwords over two instances, five are checked", async () => {
    const user = await freshUser(t, "REQUESTER", "burst");
    const answers = await Promise.all(Array.from({ length: 20 }, (_, i) => wrong(i % 2 === 0 ? one : two, user.email)));

    const statuses = answers.map((answer) => answer.status);
    expect(statuses.filter((status) => status === 401), statuses.join()).toHaveLength(5);
    expect(statuses.filter((status) => status === 429), statuses.join()).toHaveLength(15);
    expect(await sessions(user.id)).toBe(0);
  });

  it("TEST-F10-12 / AC-F10-12: a success removes the failures, and an attempt still being checked counts", async () => {
    const user = await freshUser(t, "REQUESTER", "inflight");
    for (const app of [one, two, one]) expect((await wrong(app, user.email)).status).toBe(401);

    let release = () => {};
    gate.open = new Promise<void>((resolve) => {
      release = resolve;
    });
    const checking = new Promise<void>((resolve) => {
      gate.reached = resolve;
    });
    // The fourth attempt, held while its password is checked.
    const fourth = signIn(two, user.email, HELD).then((answer) => answer);
    try {
      await checking;
      expect((await signIn(one, user.email, PASSWORD)).status).toBe(200);
    } finally {
      release();
    }
    expect((await fourth).status).toBe(401);

    const after: number[] = [];
    for (const app of [one, two, one, two, one]) after.push((await wrong(app, user.email)).status);
    expect(after).toEqual([401, 401, 401, 401, 429]);
  });
});
