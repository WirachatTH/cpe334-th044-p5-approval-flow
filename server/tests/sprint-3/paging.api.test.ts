import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startTestApp, type TestApp } from "../sprint-1/helpers/app.js";
import { INBOX, MINE, makeRequest, person, type Agent } from "./helpers.js";

// F-08 slice 3: the three lists are paged (AC-F08-19 to AC-F08-21).

const DECIDED = "/api/reviews/decided";
const BAD_PAGE = "Page must be 1 or more.";
const BAD_SIZE = "Page size must be between 1 and 100.";
const ONCE = "Give this filter once.";

let t: TestApp;

beforeAll(async () => {
  t = await startTestApp();
});
afterAll(async () => {
  await t?.drop();
});
beforeEach(() => t.throttle.clear());

async function get(agent: Agent, path: string, query = "") {
  const res = await agent.get(query === "" ? path : `${path}?${query}`);
  expect(res.status, `${path}?${query}: ${res.text}`).toBe(200);
  return res.body as { requests: { id: number; title: string }[]; total: number; page: number; pageSize: number };
}

const ids = (body: { requests: { id: number }[] }) => body.requests.map((request) => request.id);

// Three requests in a row share one time, so that a page break falls between two of them.
const at = (index: number) => new Date(Date.UTC(2026, 10, 1, 3, Math.floor(index / 3))).toISOString();

// A requester with 45 requests to one reviewer, which are in that reviewer's inbox; and another requester with 45
// requests that a second reviewer has approved. The ids are given in the order of each list.
async function threeLists() {
  const [asker, other, inboxOwner, decider] = await Promise.all([
    person(t, "REQUESTER", "asker"),
    person(t, "REQUESTER", "other"),
    person(t, "REVIEWER", "inbox"),
    person(t, "REVIEWER", "decider"),
  ]);
  const waiting: number[] = [];
  const decided: number[] = [];
  for (let index = 0; index < 45; index++) {
    const open = await makeRequest(t, {
      requesterId: asker.user.id, reviewerId: inboxOwner.user.id, title: `Waiting ${index}`, createdAt: at(index),
    });
    waiting.push(open.id);

    const done = await makeRequest(t, {
      requesterId: other.user.id, reviewerId: decider.user.id, title: `Decided ${index}`, status: "APPROVED",
      createdAt: at(index),
    });
    await t.prisma.requestEvent.create({
      data: {
        requestId: done.id, actorId: decider.user.id, type: "APPROVED", fromStatus: "SUBMITTED", toStatus: "APPROVED",
        createdAt: new Date(at(index)),
      },
    });
    decided.push(done.id);
  }
  const newestFirst = (list: number[]) => [...list].reverse();
  return [
    { name: "My Requests", agent: asker.agent, path: MINE, order: newestFirst(waiting) },
    { name: "the Review Inbox", agent: inboxOwner.agent, path: INBOX, order: waiting },
    { name: "the decided requests", agent: decider.agent, path: DECIDED, order: newestFirst(decided) },
  ];
}

describe("paged lists", () => {
  let lists: Awaited<ReturnType<typeof threeLists>>;
  beforeAll(async () => {
    lists = await threeLists();
  }, 60_000);

  it("TEST-F08-19 / AC-F08-19: 45 requests are pages of 20, 20, and 5, with none twice or missing", async () => {
    for (const { name, agent, path, order } of lists) {
      const pages = [];
      for (const page of [1, 2, 3, 4]) pages.push(await get(agent, path, `page=${page}&pageSize=20`));

      expect(pages.map((body) => body.requests.length), name).toEqual([20, 20, 5, 0]);
      expect(pages.map(({ total, page, pageSize }) => [total, page, pageSize]), name).toEqual([
        [45, 1, 20], [45, 2, 20], [45, 3, 20], [45, 4, 20],
      ]);
      expect(pages.flatMap(ids), name).toEqual(order);

      const plain = await get(agent, path);
      expect([plain.total, plain.page, plain.pageSize], name).toEqual([45, 1, 20]);
      expect(ids(plain), name).toEqual(order.slice(0, 20));

      // A page far after the last one is empty, never a server error.
      expect((await get(agent, path, "page=99999999999999999999")).requests, name).toEqual([]);
    }
  });

  // The rules allow one decision of a reviewer on a request. The list still holds a request once if the history ever
  // holds two, and the total and the pages must agree about it (review of PR #94).
  it("TEST-F08-19 / AC-F08-19: a request with two decisions of one reviewer is counted and listed once", async () => {
    const [requester, reviewer] = await Promise.all([person(t, "REQUESTER", "twice"), person(t, "REVIEWER", "twice")]);
    const made: number[] = [];
    for (let index = 0; index < 3; index++) {
      const done = await makeRequest(t, {
        requesterId: requester.user.id, reviewerId: reviewer.user.id, status: "APPROVED", createdAt: at(index),
      });
      made.push(done.id);
    }
    const decision = (requestId: number, minute: number) =>
      t.prisma.requestEvent.create({
        data: {
          requestId, actorId: reviewer.user.id, type: "APPROVED", fromStatus: "SUBMITTED", toStatus: "APPROVED",
          createdAt: new Date(Date.UTC(2026, 10, 2, 3, minute)),
        },
      });
    // The first request has an old decision and, later than all the others, a second one.
    await decision(made[0], 0);
    await decision(made[1], 1);
    await decision(made[2], 2);
    await decision(made[0], 3);

    const pages = [];
    for (const page of [1, 2, 3, 4]) pages.push(await get(reviewer.agent, DECIDED, `page=${page}&pageSize=1`));
    expect(pages.map((body) => body.total)).toEqual([3, 3, 3, 3]);
    expect(pages.map(ids)).toEqual([[made[0]], [made[2]], [made[1]], []]);
  });

  it("TEST-F08-20 / AC-F08-20: a page or a page size that is not allowed is refused", async () => {
    const refused: [string, Record<string, string>][] = [
      ["page=0", { page: BAD_PAGE }],
      ["page=-1", { page: BAD_PAGE }],
      ["page=1.5", { page: BAD_PAGE }],
      ["page=two", { page: BAD_PAGE }],
      ["page=1&page=2", { page: ONCE }],
      ["pageSize=0", { pageSize: BAD_SIZE }],
      ["pageSize=101", { pageSize: BAD_SIZE }],
      ["pageSize=2.5", { pageSize: BAD_SIZE }],
      ["pageSize[]=5", { pageSize: ONCE }],
      ["page=0&pageSize=101&status=nonsense", { page: BAD_PAGE, pageSize: BAD_SIZE, status: "Choose a status from the list." }],
    ];
    for (const { name, agent, path } of lists) {
      for (const [query, fields] of refused) {
        const res = await agent.get(`${path}?${query}`);
        expect(res.status, `${name} ${query}: ${res.text}`).toBe(400);
        expect(res.body.error.code).toBe("VALIDATION_ERROR");
        expect(res.body.error.fields, `${name} ${query}`).toEqual(fields);
      }
      expect((await get(agent, path, "pageSize=1")).requests, name).toHaveLength(1);
      expect((await get(agent, path, "pageSize=100")).requests, name).toHaveLength(45);
      const blank = await get(agent, path, "page=&pageSize=");
      expect([blank.page, blank.pageSize], name).toEqual([1, 20]);
    }
  });

  it("TEST-F08-21 / AC-F08-21: the total counts the requests that match the filters", async () => {
    const [requester, reviewer] = await Promise.all([
      person(t, "REQUESTER", "filtering"),
      person(t, "REVIEWER", "filtered"),
    ]);
    for (let index = 0; index < 45; index++) {
      await makeRequest(t, {
        requesterId: requester.user.id,
        reviewerId: reviewer.user.id,
        title: index < 25 ? `Drill ${index}` : `Saw ${index}`,
        createdAt: at(index),
      });
    }

    for (const [agent, path] of [[requester.agent, MINE], [reviewer.agent, INBOX]] as const) {
      const first = await get(agent, path, "q=drill");
      const second = await get(agent, path, "q=drill&page=2");
      expect([first.total, first.requests.length], path).toEqual([25, 20]);
      expect([second.total, second.requests.length], path).toEqual([25, 5]);
      expect([...first.requests, ...second.requests].every((r) => r.title.startsWith("Drill")), path).toBe(true);
    }
    // The decided requests count only what matches, too.
    const decider = lists[2];
    expect((await get(decider.agent, decider.path, "q=Decided 1")).total).toBe(11);
  });
});
