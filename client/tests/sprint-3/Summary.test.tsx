import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MINT, PLOY, mockApi, renderApp } from "../sprint-1/helpers.js";
import { AddressProbe, address, queries } from "./helpers.js";

// F-09: the Summary screen (contract §2.1, AC-F09-10 to -12).

afterEach(() => vi.unstubAllGlobals());

const SUMMARY = "/api/reports/summary";
const NOTHING = "No requests in this period.";
const DECISIONS = "Your decisions in this period";
const ORDER = ["SUBMITTED", "AWAITING_SECOND_APPROVAL", "RETURNED", "APPROVED", "REJECTED"];

const answer = (filled: Record<string, [number, string]>, total: [number, string], myDecisions: unknown = null) => ({
  status: 200,
  body: {
    period: { from: null, to: null },
    byStatus: ORDER.map((status) => {
      const [count, totalAmount] = filled[status] ?? [0, "0.00"];
      return { status, count, totalAmount };
    }),
    total: { count: total[0], totalAmount: total[1] },
    myDecisions,
  },
});

const SOME = answer({ SUBMITTED: [2, "18600.00"], APPROVED: [1, "250000.00"] }, [3, "268600.00"]);
const EMPTY = answer({}, [0, "0.00"]);

function open(path: string, answers: unknown[], user: unknown = PLOY) {
  const api = mockApi({
    "GET /api/auth/me": { status: 200, body: { user } },
    [`GET ${SUMMARY}`]: answers as ReturnType<typeof answer>[],
  });
  const view = renderApp(path, <AddressProbe />);
  return { api, view, typing: userEvent.setup() };
}

const table = async () =>
  within(await screen.findByRole("table"))
    .getAllByRole("row")
    .map((row) => Array.from(row.children, (cell) => cell.textContent));

const from = () => screen.getByLabelText("From");
const to = () => screen.getByLabelText("To");
const apply = () => screen.getByRole("button", { name: "Apply" });

describe("Summary", () => {
  it("TEST-F09-10 / AC-F09-10: the table has the five statuses in order and their total", async () => {
    open("/summary", [SOME]);
    expect(await table()).toEqual([
      ["Status", "Requests", "Total amount (THB)"],
      ["Submitted", "2", "18,600.00"],
      ["Awaiting second approval", "0", "0.00"],
      ["Returned", "0", "0.00"],
      ["Approved", "1", "250,000.00"],
      ["Rejected", "0", "0.00"],
      ["Total", "3", "268,600.00"],
    ]);
    expect(screen.queryByText(NOTHING)).not.toBeInTheDocument();
  });

  it("TEST-F09-10 / AC-F09-10: a period goes into the address, stays after a reload, and can be cleared", async () => {
    const first = open("/summary", [SOME, EMPTY]);
    await screen.findByRole("table");
    await first.typing.type(from(), "2026-11-01");
    await first.typing.type(to(), "2026-11-30");
    await first.typing.click(apply());

    const period = { from: "2026-11-01", to: "2026-11-30" };
    expect(await screen.findByText(NOTHING)).toBeInTheDocument();
    expect((await table()).at(-1)).toEqual(["Total", "0", "0.00"]);
    expect(address()).toEqual(period);
    expect(queries(first.api, SUMMARY)).toEqual([{}, period]);
    first.view.unmount();
    vi.unstubAllGlobals();

    const again = open("/summary?from=2026-11-01&to=2026-11-30", [EMPTY, SOME]);
    expect(await screen.findByText(NOTHING)).toBeInTheDocument();
    expect(from()).toHaveValue("2026-11-01");
    expect(to()).toHaveValue("2026-11-30");

    await again.typing.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(screen.queryByText(NOTHING)).not.toBeInTheDocument());
    expect((await table()).at(-1)).toEqual(["Total", "3", "268,600.00"]);
    expect(address()).toEqual({});
    expect(from()).toHaveValue("");
    expect(queries(again.api, SUMMARY)).toEqual([period, {}]);
  });

  it("TEST-F09-11 / AC-F09-11: invalid dates are shown beside their fields and nothing is sent", async () => {
    const { api, typing } = open("/summary", [SOME]);
    await screen.findByRole("table");

    await typing.type(from(), "tomorrow{Enter}");
    expect(from()).toHaveAccessibleDescription("Enter a date as YYYY-MM-DD.");
    expect(from()).toHaveFocus();

    await typing.clear(from());
    await typing.type(from(), "2026-11-02");
    await typing.type(to(), "2026-11-01{Enter}");
    expect(to()).toHaveAccessibleDescription("The end date is before the start date.");
    expect(to()).toHaveFocus();
    expect(queries(api, SUMMARY)).toHaveLength(1);
  });

  it("TEST-F09-11 / AC-F09-11: the messages of the API are shown the same way", async () => {
    const message = "Enter a date as YYYY-MM-DD.";
    open("/summary?to=never", [
      { status: 400, body: { error: { code: "VALIDATION_ERROR", message: "Some fields need attention.", fields: { to: message } } } },
    ]);
    await waitFor(() => expect(screen.getByLabelText("To")).toHaveAccessibleDescription(message));
    expect(to()).toHaveFocus();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("TEST-F09-11 / AC-F09-11: a failure offers to try again", async () => {
    const { typing } = open("/summary", [{ status: 500 }, SOME]);
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong. Please try again.");
    await typing.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("table")).toBeInTheDocument();
  });

  it("TEST-F09-12 / AC-F09-12: a requester has Summary in the navigation, without decisions of their own", async () => {
    open("/summary", [SOME]);
    await screen.findByRole("table");
    const link = within(screen.getByRole("navigation")).getByRole("link", { name: "Summary" });
    expect(link).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("heading", { name: DECISIONS })).not.toBeInTheDocument();
  });

  it("TEST-F09-12 / AC-F09-12: a reviewer also sees what they decided in the period", async () => {
    open("/summary", [answer({}, [0, "0.00"], { approved: 4, rejected: 1 })], MINT);
    expect(await screen.findByRole("heading", { name: DECISIONS })).toBeInTheDocument();
    expect(screen.getByText("Approved: 4")).toBeInTheDocument();
    expect(screen.getByText("Rejected: 1")).toBeInTheDocument();
    // No request was submitted in the period, and the decisions still count (contract §1.5).
    expect(screen.getByText(NOTHING)).toBeInTheDocument();
    expect(within(screen.getByRole("navigation")).getByRole("link", { name: "Summary" })).toBeInTheDocument();
  });
});
