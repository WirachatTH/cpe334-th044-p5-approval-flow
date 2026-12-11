import type { RequestEventType, RequestStatus } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startTestApp, type TestApp } from "../sprint-1/helpers/app.js";
import { makeRequest, person, type Agent } from "./helpers.js";

// F-09: the numbers of the summary (FR-18; AC-F09-01 to -03, -06, and -09). Access is in summary-access.api.test.ts.

const SUMMARY = "/api/reports/summary";
const STATUSES: RequestStatus[] = ["SUBMITTED", "AWAITING_SECOND_APPROVAL", "RETURNED", "APPROVED", "REJECTED"];

let t: TestApp;

beforeAll(async () => {
  t = await startTestApp();
});
afterAll(async () => {
  await t?.drop();
});
beforeEach(() => t.throttle.clear());

interface Summary {
  period: { from: string | null; to: string | null };
  byStatus: { status: string; count: number; totalAmount: string }[];
  total: { count: number; totalAmount: string };
  myDecisions: { approved: number; rejected: number } | null;
}

async function summary(agent: Agent, query = ""): Promise<Summary> {
  const res = await agent.get(query === "" ? SUMMARY : `${SUMMARY}?${query}`);
  expect(res.status, `${SUMMARY}?${query}: ${res.text}`).toBe(200);
  return res.body;
}

// The rows of byStatus, written short: only the statuses that are not zero need to be named.
const rows = (filled: Partial<Record<RequestStatus, [number, string]>> = {}) =>
  STATUSES.map((status) => {
    const [count, totalAmount] = filled[status] ?? [0, "0.00"];
    return { status, count, totalAmount };
  });

const pair = () => Promise.all([person(t, "REQUESTER", "ploy"), person(t, "REVIEWER", "mint")]);

describe("summary numbers", () => {
  it("TEST-F09-01 / AC-F09-01: each status has its count and total, and the total is their sum", async () => {
    const [ploy, mint] = await pair();
    const make = (status: RequestStatus, amount: string) =>
      makeRequest(t, { requesterId: ploy.user.id, reviewerId: mint.user.id, status, amount });
    await make("SUBMITTED", "100.00");
    await make("SUBMITTED", "18500.00");
    await make("AWAITING_SECOND_APPROVAL", "250000.00");
    await make("RETURNED", "40.50");
    await make("APPROVED", "999.99");
    await make("REJECTED", "0.01");

    expect(await summary(ploy.agent)).toEqual({
      period: { from: null, to: null },
      byStatus: rows({
        SUBMITTED: [2, "18600.00"],
        AWAITING_SECOND_APPROVAL: [1, "250000.00"],
        RETURNED: [1, "40.50"],
        APPROVED: [1, "999.99"],
        REJECTED: [1, "0.01"],
      }),
      total: { count: 6, totalAmount: "269640.50" },
      myDecisions: null,
    });
  });

  it("TEST-F09-02 / AC-F09-02: amounts are added exactly", async () => {
    const [ploy, mint] = await pair();
    for (const amount of ["0.01", "0.02", "999999.99"]) {
      await makeRequest(t, { requesterId: ploy.user.id, reviewerId: mint.user.id, amount });
    }
    const result = await summary(ploy.agent);
    expect(result.total).toEqual({ count: 3, totalAmount: "1000000.02" });
    expect(result.byStatus[0].totalAmount).toBe("1000000.02");
  });

  it("TEST-F09-03 / AC-F09-03: a period holds the requests submitted on its days in Bangkok", async () => {
    const [ploy, mint] = await pair();
    // Midnight in Bangkok is 17:00 UTC of the day before. The period is 10 and 11 November.
    for (const [createdAt, amount] of [
      ["2026-11-09T16:59:59.999Z", "1.00"],
      ["2026-11-09T17:00:00.000Z", "2.00"],
      ["2026-11-11T16:59:59.999Z", "4.00"],
      ["2026-11-11T17:00:00.000Z", "8.00"],
    ]) {
      await makeRequest(t, { requesterId: ploy.user.id, reviewerId: mint.user.id, createdAt, amount });
    }

    const result = await summary(ploy.agent, "from=2026-11-10&to=2026-11-11");
    expect(result.period).toEqual({ from: "2026-11-10", to: "2026-11-11" });
    expect(result.total).toEqual({ count: 2, totalAmount: "6.00" });
    expect((await summary(ploy.agent, "from=2026-11-10")).total.totalAmount).toBe("14.00");
    const upTo = await summary(ploy.agent, "to=2026-11-11");
    expect(upTo.period).toEqual({ from: null, to: "2026-11-11" });
    expect(upTo.total.totalAmount).toBe("7.00");
  });

  it("TEST-F09-06 / AC-F09-06: my decisions are counted by the day I decided", async () => {
    const [ploy, mint] = await pair();
    const korn = await person(t, "REVIEWER", "korn");
    const make = (createdAt: string, reviewerId = mint.user.id) =>
      makeRequest(t, { requesterId: ploy.user.id, reviewerId, status: "APPROVED", createdAt });
    const decision = async (type: RequestEventType, at: string, actorId = mint.user.id, createdAt = at) => {
      const request = await make(createdAt, actorId);
      await t.prisma.requestEvent.create({
        data: {
          requestId: request.id,
          actorId,
          type,
          fromStatus: "SUBMITTED",
          toStatus: type === "REJECTED" ? "REJECTED" : type === "RETURNED" ? "RETURNED" : "APPROVED",
          reason: type === "REJECTED" || type === "RETURNED" ? "Add the model number." : null,
          createdAt: new Date(at),
        },
      });
    };
    // The period is 10 November: from 09 November 17:00 UTC to 10 November 17:00 UTC.
    await decision("APPROVED", "2026-11-09T17:00:00.000Z");
    await decision("FIRST_APPROVED", "2026-11-10T16:59:59.999Z");
    await decision("REJECTED", "2026-11-10T05:00:00.000Z");
    // Submitted before the period, decided inside it.
    await decision("APPROVED", "2026-11-10T06:00:00.000Z", mint.user.id, "2026-11-01T03:00:00.000Z");
    // Just outside the two midnights.
    await decision("APPROVED", "2026-11-09T16:59:59.999Z");
    await decision("REJECTED", "2026-11-10T17:00:00.000Z");
    // A return is not a decision, and another reviewer's decision is not mine.
    await decision("RETURNED", "2026-11-10T07:00:00.000Z");
    await decision("APPROVED", "2026-11-10T08:00:00.000Z", korn.user.id);

    const period = "from=2026-11-10&to=2026-11-10";
    expect((await summary(mint.agent, period)).myDecisions).toEqual({ approved: 3, rejected: 1 });
    expect((await summary(mint.agent)).myDecisions).toEqual({ approved: 4, rejected: 2 });
    expect((await summary(korn.agent, period)).myDecisions).toEqual({ approved: 1, rejected: 0 });
  });

  it("TEST-F09-09 / AC-F09-09: a period with nothing in it is all zeros", async () => {
    const [ploy, mint] = await pair();
    await makeRequest(t, { requesterId: ploy.user.id, reviewerId: mint.user.id });
    const empty = {
      period: { from: "2020-01-01", to: "2020-01-31" },
      byStatus: rows(),
      total: { count: 0, totalAmount: "0.00" },
    };
    const query = "from=2020-01-01&to=2020-01-31";
    expect(await summary(ploy.agent, query)).toEqual({ ...empty, myDecisions: null });
    expect(await summary(mint.agent, query)).toEqual({ ...empty, myDecisions: { approved: 0, rejected: 0 } });
  });
});
