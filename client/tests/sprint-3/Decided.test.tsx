import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CREATED, DECIDED_AT, MINT, PLOY, mockApi, renderApp } from "../sprint-1/helpers.js";
import { AddressProbe, NO_MATCH, address, field, queries } from "./helpers.js";

// F-08 slice 2: the "Decided" screen of a reviewer (contract §2.1, AC-F08-18).

afterEach(() => vi.unstubAllGlobals());

const DECIDED = "/api/reviews/decided";
const SIGNED_IN = { "GET /api/auth/me": { status: 200, body: { user: MINT } } };
const NONE = "You have not decided any requests yet.";

const decision = (overrides: Record<string, unknown> = {}) => ({
  id: 63,
  requestNumber: "REQ-000063",
  title: "Lab supplies",
  amount: "150000.00",
  requester: { id: 1, name: "Ploy Srisawat" },
  status: "AWAITING_SECOND_APPROVAL",
  createdAt: CREATED,
  myDecision: { type: "FIRST_APPROVED", at: DECIDED_AT },
  ...overrides,
});
const REJECTED = decision({
  id: 64,
  requestNumber: "REQ-000064",
  title: "Second drill",
  amount: "1250.50",
  status: "REJECTED",
  myDecision: { type: "REJECTED", at: DECIDED_AT },
});
const list = (...requests: unknown[]) => ({ status: 200, body: { requests } });

const cells = (name: string) =>
  within(screen.getByRole("link", { name }).closest("tr")!)
    .getAllByRole("cell")
    .map((cell) => cell.textContent);

describe("Decided requests", () => {
  it("TEST-F08-18 / AC-F08-18: the reviewer has the link after the Review Inbox, marked as current", async () => {
    mockApi({ ...SIGNED_IN, [`GET ${DECIDED}`]: list() });
    renderApp("/reviews/decided");

    expect(await screen.findByRole("heading", { name: "Decided" })).toBeInTheDocument();
    const links = within(screen.getByRole("navigation")).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Review Inbox", "Decided", "My Requests", "New Request", "Summary",
    ]);
    expect(links.filter((link) => link.getAttribute("aria-current") === "page")).toEqual([links[1]]);
  });

  it("TEST-F08-18 / AC-F08-18: each decision is a row with the request and what I decided", async () => {
    mockApi({ ...SIGNED_IN, [`GET ${DECIDED}`]: list(decision(), REJECTED) });
    renderApp("/reviews/decided");

    const link = await screen.findByRole("link", { name: "REQ-000063" });
    expect(link).toHaveAttribute("href", "/requests/63");
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Number", "Title", "Requester", "Amount (THB)", "Current status", "Your decision", "Decided on",
    ]);
    expect(cells("REQ-000063")).toEqual([
      "REQ-000063", "Lab supplies", "Ploy Srisawat", "150,000.00", "Awaiting second approval", "First approval",
      "14 Nov 2026 17:00",
    ]);
    expect(cells("REQ-000064")).toEqual([
      "REQ-000064", "Second drill", "Ploy Srisawat", "1,250.50", "Rejected", "Rejected", "14 Nov 2026 17:00",
    ]);
  });

  it("TEST-F08-18 / AC-F08-18: without any decision, the screen says so", async () => {
    mockApi({ ...SIGNED_IN, [`GET ${DECIDED}`]: list() });
    renderApp("/reviews/decided");

    expect(await screen.findByText(NONE)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("TEST-F08-18 / AC-F08-18: the filter bar offers every status and follows the address", async () => {
    const api = mockApi({ ...SIGNED_IN, [`GET ${DECIDED}`]: [list(decision(), REJECTED), list()] });
    renderApp("/reviews/decided", <AddressProbe />);
    await screen.findByRole("link", { name: "REQ-000063" });
    const typing = userEvent.setup();

    expect(Array.from((field("status") as HTMLSelectElement).options, (o) => o.text)).toEqual([
      "All", "Submitted", "Approved", "Rejected", "Returned", "Awaiting second approval",
    ]);
    await typing.selectOptions(field("status"), "Approved");
    await typing.click(screen.getByRole("button", { name: "Apply filters" }));

    expect(await screen.findByText(NO_MATCH)).toBeInTheDocument();
    expect(screen.queryByText(NONE)).not.toBeInTheDocument();
    expect(address()).toEqual({ status: "APPROVED" });
    expect(queries(api, DECIDED)).toEqual([{}, { status: "APPROVED" }]);
  });

  it("TEST-F08-18 / AC-F08-18: a failure offers to try again", async () => {
    mockApi({ ...SIGNED_IN, [`GET ${DECIDED}`]: [{ status: 500 }, list(decision())] });
    renderApp("/reviews/decided");

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong. Please try again.");
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "REQ-000063" })).toBeInTheDocument();
  });

  it("TEST-F08-18 / AC-F08-18: a requester has no link, and opening the screen asks for nothing", async () => {
    const api = mockApi({ "GET /api/auth/me": { status: 200, body: { user: PLOY } } });
    renderApp("/reviews/decided");

    expect(await screen.findByText("This page is not available to you.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("navigation")).toBeInTheDocument());
    expect(within(screen.getByRole("navigation")).queryByRole("link", { name: "Decided" })).not.toBeInTheDocument();
    expect(api.calls.some((call) => call.path === DECIDED)).toBe(false);
  });
});
