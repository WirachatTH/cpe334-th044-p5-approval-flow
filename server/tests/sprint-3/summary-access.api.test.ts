import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startTestApp, type TestApp } from "../sprint-1/helpers/app.js";
import { makeRequest, person, search, type Agent } from "./helpers.js";

// F-09: whose requests the summary counts, and who may ask (BR-08, BR-18; AC-F09-04, -05, -07, and -08).

const SUMMARY = "/api/reports/summary";

let t: TestApp;

beforeAll(async () => {
  t = await startTestApp();
});
afterAll(async () => {
  await t?.drop();
});
beforeEach(() => t.throttle.clear());

async function totalOf(agent: Agent, query = "") {
  const res = await agent.get(query === "" ? SUMMARY : `${SUMMARY}?${query}`);
  expect(res.status, `${SUMMARY}?${query}: ${res.text}`).toBe(200);
  return res.body.total as { count: number; totalAmount: string };
}

describe("summary access", () => {
  // Waiting requests are visible to every reviewer, so this test comes before any test that makes one.
  it("TEST-F09-05 / AC-F09-05: a reviewer counts the requests they may open, and no others", async () => {
    const [ploy, mint, korn] = await Promise.all([
      person(t, "REQUESTER", "ploy"),
      person(t, "REVIEWER", "mint"),
      person(t, "REVIEWER", "korn"),
    ]);
    const make = (row: Partial<Parameters<typeof makeRequest>[1]>, amount: string) =>
      makeRequest(t, { requesterId: ploy.user.id, reviewerId: mint.user.id, ...row, amount });

    await make({ requesterId: mint.user.id, reviewerId: korn.user.id }, "1.00"); // her own
    await make({}, "2.00"); // assigned to her
    await make({ status: "APPROVED" }, "4.00"); // assigned to her, decided
    // Waiting for a second approval: assigned to Korn, who approved it first.
    await make({ reviewerId: korn.user.id, status: "AWAITING_SECOND_APPROVAL" }, "8.00");
    // She gave the second decision on a request assigned to Korn.
    const second = await make({ reviewerId: korn.user.id, status: "APPROVED" }, "16.00");
    await t.prisma.approvalRequest.update({
      where: { id: second.id },
      data: { firstApprovedById: korn.user.id, firstApprovedAt: new Date(), decidedById: mint.user.id },
    });
    // Korn's, with no part for Mint.
    await make({ reviewerId: korn.user.id }, "32.00");
    await make({ reviewerId: korn.user.id, status: "REJECTED" }, "64.00");

    expect(await totalOf(mint.agent)).toEqual({ count: 5, totalAmount: "31.00" });
  });

  it("TEST-F09-04 / AC-F09-04: a requester counts their own requests, whatever the query says", async () => {
    const [ploy, nattapong, mint] = await Promise.all([
      person(t, "REQUESTER", "ploy"),
      person(t, "REQUESTER", "nattapong"),
      person(t, "REVIEWER", "mint"),
    ]);
    await makeRequest(t, { requesterId: ploy.user.id, reviewerId: mint.user.id, amount: "10.00" });
    await makeRequest(t, { requesterId: ploy.user.id, reviewerId: mint.user.id, amount: "20.00" });
    await makeRequest(t, {
      requesterId: nattapong.user.id, reviewerId: mint.user.id, amount: "500.00", status: "AWAITING_SECOND_APPROVAL",
    });

    expect(await totalOf(ploy.agent)).toEqual({ count: 2, totalAmount: "30.00" });
    expect(await totalOf(nattapong.agent)).toEqual({ count: 1, totalAmount: "500.00" });
    const asNattapong = String(nattapong.user.id);
    const forged = search({ requesterId: asNattapong, userId: asNattapong });
    expect(await totalOf(ploy.agent, forged)).toEqual({ count: 2, totalAmount: "30.00" });
  });

  it("TEST-F09-07 / AC-F09-07: invalid dates are refused with the field they are in", async () => {
    const ploy = await person(t, "REQUESTER", "ploy");
    const format = "Enter a date as YYYY-MM-DD.";
    const once = "Give this filter once.";
    const refused: [string, Record<string, string>][] = [
      ["from=10/11/2026", { from: format }],
      ["to=2026-02-30", { to: format }],
      ["from=soon&to=later", { from: format, to: format }],
      ["from=2026-11-02&to=2026-11-01", { to: "The end date is before the start date." }],
      ["from=2026-11-01&from=2026-11-02", { from: once }],
      ["to[]=2026-11-01", { to: once }],
    ];
    for (const [query, fields] of refused) {
      const res = await ploy.agent.get(`${SUMMARY}?${query}`);
      expect(res.status, `${query}: ${res.text}`).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
      expect(res.body.error.fields, query).toEqual(fields);
    }
    // A blank date and a parameter the summary does not know are ignored, also one that a list would refuse.
    await totalOf(ploy.agent, "from=&to=&status=nonsense&page=0");
  });

  it("TEST-F09-08 / AC-F09-08: nothing is answered without a session", async () => {
    for (const query of ["", "?from=2026-11-01", "?from=bad"]) {
      const res = await request(t.app).get(`${SUMMARY}${query}`);
      expect(res.status, res.text).toBe(401);
      expect(res.body.error.code).toBe("UNAUTHENTICATED");
      expect(Object.keys(res.body)).toEqual(["error"]);
    }
  });
});
