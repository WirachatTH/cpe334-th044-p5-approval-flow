import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PLOY, mockApi, renderApp, requestSummary, type Reply } from "../sprint-1/helpers.js";

// F-10 part F (contract §2.1, AC-F10-10, case (c) of TEST-F10-10; review of PR #97): a tab asks who is signed in when
// it gets focus. If that check is still on its way when the user logs out in this tab, its late answer ("Ploy") must
// not sign the tab back in.

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("sign-out across tabs", () => {
  it("TEST-F10-10 / AC-F10-10 (c): an answer that arrives after Log out does not sign the tab back in", async () => {
    let answerHeldCheck: (reply: Reply) => void = () => {};
    const heldCheck = new Promise<Reply>((resolve) => {
      answerHeldCheck = resolve;
    });
    mockApi({
      // The first check is the one on load; the second, sent on focus, is held open until the test answers it.
      "GET /api/auth/me": [{ status: 200, body: { user: PLOY } }, () => heldCheck],
      "GET /api/requests/mine": {
        status: 200,
        body: { requests: [requestSummary()], total: 1, page: 1, pageSize: 20 },
      },
      "POST /api/auth/logout": { status: 204 },
    });

    renderApp("/requests");
    expect(await screen.findByText(requestSummary().title)).toBeInTheDocument();

    fireEvent.focus(window);
    await userEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();

    // The check sent before Log out now answers that Ploy is signed in.
    await act(async () => {
      answerHeldCheck({ status: 200, body: { user: PLOY } });
      await heldCheck;
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByText(requestSummary().title)).not.toBeInTheDocument();
    expect(screen.queryByText(PLOY.name)).not.toBeInTheDocument();
  });
});
