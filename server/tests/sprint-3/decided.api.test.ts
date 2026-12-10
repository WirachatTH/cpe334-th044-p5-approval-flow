import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startTestApp, type TestApp } from "../sprint-1/helpers/app.js";
import { decide, resubmit, sendReturn } from "../sprint-2/helpers.js";
import { REJECTION, anotherReviewer, highScenario } from "../sprint-2/second-approval-helpers.js";
import { makeRequest, person, search, titles, type Agent } from "./helpers.js";

// F-08 slice 2: the requests a reviewer has decided (FR-17, BR-18; AC-F08-14 to AC-F08-17). Every decision is made
// through the API, so the list is read from the history that the product really writes.

const DECIDED = "/api/reviews/decided";

interface Item {
  id: number;
  title: string;
  status: string;
  myDecision: { type: string; at: string };
}

let t: TestApp;

beforeAll(async () => {
  t = await startTestApp();
});
afterAll(async () => {
  await t?.drop();
});
beforeEach(() => t.throttle.clear());

async function listOf(agent: Agent, query = ""): Promise<Item[]> {
  const res = await agent.get(query === "" ? DECIDED : `${DECIDED}?${query}`);
  expect(res.status, `${DECIDED}?${query}: ${res.text}`).toBe(200);
  return res.body.requests;
}

const summary = (items: Item[]) => items.map((item) => [item.id, item.myDecision.type, item.status]);

async function ok(call: PromiseLike<{ status: number; text: string }>) {
  const res = await call;
  expect(res.status, res.text).toBe(200);
}

describe("decided requests", () => {
  it("TEST-F08-14 / AC-F08-14: a reviewer sees their own decisions, the newest first", async () => {
    const [ploy, mint, korn] = await Promise.all([
      person(t, "REQUESTER", "ploy"),
      person(t, "REVIEWER", "mint"),
      person(t, "REVIEWER", "korn"),
    ]);
    const make = (title: string, createdAt: string, reviewerId = mint.user.id) =>
      makeRequest(t, { requesterId: ploy.user.id, reviewerId, title, createdAt });
    const oldest = await make("Oldest", "2026-11-01T03:00:00.000Z");
    const middle = await make("Middle", "2026-11-02T03:00:00.000Z");
    const newest = await make("Newest", "2026-11-03T03:00:00.000Z");
    await make("Undecided", "2026-11-04T03:00:00.000Z");
    const returned = await make("Returned", "2026-11-05T03:00:00.000Z");
    const korns = await make("Decided by Korn", "2026-11-06T03:00:00.000Z", korn.user.id);

    // Decided in an order that is neither the order of submission nor its reverse.
    await ok(decide(mint.agent, middle.id, { decision: "APPROVE" }));
    await ok(decide(mint.agent, newest.id, REJECTION));
    await ok(decide(mint.agent, oldest.id, { decision: "APPROVE" }));
    await ok(sendReturn(mint.agent, returned.id));
    await ok(decide(korn.agent, korns.id, { decision: "APPROVE" }));

    const mine = await listOf(mint.agent);
    expect(summary(mine)).toEqual([
      [oldest.id, "APPROVED", "APPROVED"],
      [newest.id, "REJECTED", "REJECTED"],
      [middle.id, "APPROVED", "APPROVED"],
    ]);

    const event = await t.prisma.requestEvent.findFirstOrThrow({
      where: { requestId: oldest.id, actorId: mint.user.id },
    });
    expect(mine[0]).toEqual({
      id: oldest.id,
      requestNumber: oldest.requestNumber,
      title: "Oldest",
      amount: "100.00",
      requester: { id: ploy.user.id, name: ploy.user.name },
      status: "APPROVED",
      createdAt: "2026-11-01T03:00:00.000Z",
      myDecision: { type: "APPROVED", at: event.createdAt.toISOString() },
    });

    expect(summary(await listOf(korn.agent))).toEqual([[korns.id, "APPROVED", "APPROVED"]]);
    // No parameter names another person (BR-18).
    const asKorn = search({ actorId: String(korn.user.id), reviewerId: String(korn.user.id) });
    expect(summary(await listOf(mint.agent, asKorn))).toEqual(summary(mine));
    expect(await listOf((await anotherReviewer(t, "new")).agent)).toEqual([]);
  });

  it("TEST-F08-15 / AC-F08-15: a first approval is a decision, and so is the second one", async () => {
    const s = await highScenario(t);
    await ok(decide(s.firstAgent, s.request.id, { decision: "APPROVE" }));

    expect(summary(await listOf(s.firstAgent))).toEqual([
      [s.request.id, "FIRST_APPROVED", "AWAITING_SECOND_APPROVAL"],
    ]);
    // The request waits in the second reviewer's inbox, and is not yet one of their decisions.
    expect(await listOf(s.secondAgent)).toEqual([]);

    await ok(decide(s.secondAgent, s.request.id, { decision: "APPROVE" }));
    expect(summary(await listOf(s.firstAgent))).toEqual([[s.request.id, "FIRST_APPROVED", "APPROVED"]]);
    expect(summary(await listOf(s.secondAgent))).toEqual([[s.request.id, "APPROVED", "APPROVED"]]);
  });

  it("TEST-F08-15 / AC-F08-15: a second rejection is the second reviewer's decision", async () => {
    const s = await highScenario(t, "100000.01");
    await ok(decide(s.firstAgent, s.request.id, { decision: "APPROVE" }));
    await ok(decide(s.secondAgent, s.request.id, REJECTION));

    expect(summary(await listOf(s.secondAgent))).toEqual([[s.request.id, "REJECTED", "REJECTED"]]);
    expect(summary(await listOf(s.firstAgent))).toEqual([[s.request.id, "FIRST_APPROVED", "REJECTED"]]);
  });

  it("TEST-F08-15 / AC-F08-15: a return is not a decision, and a request appears once", async () => {
    const s = await highScenario(t, "500.00");
    await ok(sendReturn(s.firstAgent, s.request.id));
    expect(await listOf(s.firstAgent)).toEqual([]);

    await ok(resubmit(s.requesterAgent, s.request.id));
    expect(await listOf(s.firstAgent)).toEqual([]);

    // The resubmitted amount is the one of VALUES, which needs one approval. A resubmitted request is decided by its
    // revision (F-06).
    await ok(decide(s.firstAgent, s.request.id, { decision: "APPROVE", revision: 1 }));
    expect(summary(await listOf(s.firstAgent))).toEqual([[s.request.id, "APPROVED", "APPROVED"]]);
  });

  it("TEST-F08-16 / AC-F08-16: the filters apply to the decided requests", async () => {
    const [ploy, mint, korn] = await Promise.all([
      person(t, "REQUESTER", "ploy"),
      person(t, "REVIEWER", "mint"),
      person(t, "REVIEWER", "korn"),
    ]);
    const make = (title: string, amount: string, createdAt: string, reviewerId = mint.user.id) =>
      makeRequest(t, { requesterId: ploy.user.id, reviewerId, title, amount, createdAt });
    const alpha = await make("Alpha drill", "100.00", "2026-11-01T03:00:00.000Z");
    const beta = await make("Beta drill", "500.00", "2026-11-05T03:00:00.000Z");
    const gamma = await make("Gamma saw", "200000.00", "2026-11-10T03:00:00.000Z");
    const other = await make("Alpha drill of Korn", "100.00", "2026-11-01T03:00:00.000Z", korn.user.id);

    await ok(decide(mint.agent, alpha.id, { decision: "APPROVE" }));
    await ok(decide(mint.agent, beta.id, REJECTION));
    await ok(decide(mint.agent, gamma.id, { decision: "APPROVE" }));
    await ok(decide(korn.agent, other.id, { decision: "APPROVE" }));

    const find = (values: Record<string, string>) => titles(mint.agent, DECIDED, search(values));
    expect(await find({})).toEqual(["Gamma saw", "Beta drill", "Alpha drill"]);
    expect(await find({ q: "DRILL" })).toEqual(["Beta drill", "Alpha drill"]);
    expect(await find({ q: alpha.requestNumber })).toEqual(["Alpha drill"]);
    expect(await find({ status: "APPROVED" })).toEqual(["Alpha drill"]);
    expect(await find({ status: "AWAITING_SECOND_APPROVAL" })).toEqual(["Gamma saw"]);
    expect(await find({ status: "SUBMITTED" })).toEqual([]);
    expect(await find({ from: "2026-11-05", to: "2026-11-05" })).toEqual(["Beta drill"]);
    expect(await find({ minAmount: "100", maxAmount: "500.00" })).toEqual(["Beta drill", "Alpha drill"]);
    expect(
      await find({
        q: "drill", status: "APPROVED", from: "2026-11-01", to: "2026-11-01", minAmount: "100", maxAmount: "100",
      }),
    ).toEqual(["Alpha drill"]);
    expect(await find({ q: "Alpha drill of Korn" })).toEqual([]);

    const invalid = await mint.agent.get(`${DECIDED}?status=nonsense&from=bad&q=a&q=b`);
    expect(invalid.status, invalid.text).toBe(400);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
    expect(invalid.body.error.fields).toEqual({
      status: "Choose a status from the list.",
      from: "Enter a date as YYYY-MM-DD.",
      q: "Give this filter once.",
    });
  });

  it("TEST-F08-17 / AC-F08-17: a requester and a visitor are refused", async () => {
    const ploy = await person(t, "REQUESTER", "ploy");

    // With a valid filter and with an invalid one: the caller is refused before the filters are read.
    for (const query of ["", "?status=APPROVED", "?status=nonsense"]) {
      const asRequester = await ploy.agent.get(`${DECIDED}${query}`);
      expect(asRequester.status, asRequester.text).toBe(403);
      expect(asRequester.body.error.code).toBe("FORBIDDEN");
      expect(Object.keys(asRequester.body)).toEqual(["error"]);

      const noSession = await request(t.app).get(`${DECIDED}${query}`);
      expect(noSession.status, noSession.text).toBe(401);
      expect(noSession.body.error.code).toBe("UNAUTHENTICATED");
      expect(Object.keys(noSession.body)).toEqual(["error"]);
    }
  });
});
