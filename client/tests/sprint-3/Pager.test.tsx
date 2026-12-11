import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MINT, PLOY, inboxItem, mockApi, renderApp, requestSummary } from "../sprint-1/helpers.js";
import { AddressProbe, address, field, queries } from "./helpers.js";

// F-08 slice 3: the pager under the three lists (contract §2.1, AC-F08-22).

afterEach(() => vi.unstubAllGlobals());

const MINE = "/api/requests/mine";
const NOTHING_HERE = "There are no requests on this page.";

// One page of a list of `total` requests; its only row is named after the page.
const pageOf = (page: number, total = 45, row: unknown = requestSummary({ requestNumber: `REQ-00000${page}` })) => ({
  status: 200,
  body: { requests: page > Math.ceil(total / 20) ? [] : [row], total, page, pageSize: 20 },
});

async function open(path: string, ...answers: ReturnType<typeof pageOf>[]) {
  const api = mockApi({ "GET /api/auth/me": { status: 200, body: { user: PLOY } }, [`GET ${MINE}`]: answers });
  renderApp(path, <AddressProbe />);
  await screen.findByLabelText("Search number or title");
  return { api, user: userEvent.setup() };
}

const previous = () => screen.getByRole("button", { name: "Previous" });
const next = () => screen.getByRole("button", { name: "Next" });
const shows = async (text: string) => expect(await screen.findByText(text)).toBeInTheDocument();

describe("pager", () => {
  it("TEST-F08-22 / AC-F08-22: the pages follow the address, and the ends disable a button", async () => {
    const { api, user } = await open("/requests", pageOf(1), pageOf(2), pageOf(3), pageOf(2), pageOf(1));
    await shows("Page 1 of 3");
    expect(previous()).toBeDisabled();
    expect(next()).toBeEnabled();

    await user.click(next());
    await shows("Page 2 of 3");
    expect(screen.getByRole("link", { name: "REQ-000002" })).toBeInTheDocument();
    expect(address()).toEqual({ page: "2" });
    expect(previous()).toBeEnabled();

    await user.click(next());
    await shows("Page 3 of 3");
    expect(next()).toBeDisabled();

    await user.click(previous());
    await shows("Page 2 of 3");
    await user.click(previous());
    await shows("Page 1 of 3");
    // Page 1 leaves the address as it is without paging.
    expect(address()).toEqual({});
    expect(queries(api, MINE)).toEqual([{}, { page: "2" }, { page: "3" }, { page: "2" }, {}]);
  });

  it("TEST-F08-22 / AC-F08-22: paging keeps the filters, and applying or clearing them returns to page 1", async () => {
    const { api, user } = await open("/requests?q=drill", pageOf(1), pageOf(2), pageOf(1), pageOf(1));
    await shows("Page 1 of 3");
    await user.click(next());
    await shows("Page 2 of 3");
    expect(address()).toEqual({ q: "drill", page: "2" });

    await user.clear(field("q"));
    await user.type(field("q"), "saw{Enter}");
    await shows("Page 1 of 3");
    expect(address()).toEqual({ q: "saw" });

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(queries(api, MINE)).toHaveLength(4));
    expect(address()).toEqual({});
    expect(queries(api, MINE)).toEqual([{ q: "drill" }, { q: "drill", page: "2" }, { q: "saw" }, {}]);
  });

  it("TEST-F08-22 / AC-F08-22: clearing the filters on a later page returns to page 1", async () => {
    const { user } = await open("/requests?q=drill&page=2", pageOf(2), pageOf(1));
    await shows("Page 2 of 3");
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await shows("Page 1 of 3");
    expect(address()).toEqual({});
  });

  it("TEST-F08-22 / AC-F08-22: after the last page the screen says so, and Previous goes to the last page", async () => {
    const { user } = await open("/requests?page=9", pageOf(9), pageOf(3));
    await shows(NOTHING_HERE);
    expect(screen.queryByText("You have not submitted any requests yet.", { exact: false })).not.toBeInTheDocument();
    expect(next()).toBeDisabled();

    await user.click(previous());
    await shows("Page 3 of 3");
    expect(address()).toEqual({ page: "3" });
  });

  it("TEST-F08-22 / AC-F08-22: one page needs no pager", async () => {
    await open("/requests", pageOf(1, 20));
    expect(await screen.findByRole("link", { name: "REQ-000001" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next" })).not.toBeInTheDocument();
    expect(screen.queryByText(/^Page \d/)).not.toBeInTheDocument();
  });

  it.each([
    ["Review Inbox", "/reviews", "/api/reviews/inbox", inboxItem()],
    [
      "decided requests",
      "/reviews/decided",
      "/api/reviews/decided",
      { ...inboxItem(), status: "APPROVED", myDecision: { type: "APPROVED", at: "2026-11-14T10:00:00.000Z" } },
    ],
  ])("TEST-F08-22 / AC-F08-22: the %s has the same pager", async (_name, path, route, row) => {
    const api = mockApi({
      "GET /api/auth/me": { status: 200, body: { user: MINT } },
      [`GET ${route}`]: [pageOf(1, 45, row), pageOf(2, 45, row)],
    });
    renderApp(path, <AddressProbe />);
    await shows("Page 1 of 3");
    await userEvent.setup().click(next());
    await shows("Page 2 of 3");
    expect(queries(api, route)).toEqual([{}, { page: "2" }]);
  });
});
