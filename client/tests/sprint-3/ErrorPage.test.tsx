import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PLOY, REVIEWERS, currentPath, mockApi, renderApp, requestSummary } from "../sprint-1/helpers.js";

// F-10 part E (contract §2.1, AC-F10-09): a screen that fails while it renders shows the error page, with Reload and
// without any technical detail. The failure is a real one: My Requests gets a row without its reviewer, so reading
// the reviewer's name throws inside the screen.

// The message of the TypeError that the screen throws. It must never reach the page.
const TECHNICAL = /Cannot read properties|undefined|TypeError|reading 'name'/;
// A line of a stack trace, or a source file name.
const STACK = /\bat \w|\.tsx?\b|\.js\b/;

// Outside the routes, so it still works when a screen has failed: the way a user would go to another address.
function GoToNewRequest() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate("/requests/new")}>
      Test: go to New Request
    </button>
  );
}

describe("error page", () => {
  beforeEach(() => {
    // React reports the caught error on the console; the test checks the page, not the console.
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockApi({
      "GET /api/auth/me": { status: 200, body: { user: PLOY } },
      "GET /api/requests/mine": {
        status: 200,
        body: { requests: [requestSummary({ assignedReviewer: undefined })] },
      },
      "GET /api/reviewers": { status: 200, body: { reviewers: REVIEWERS } },
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("TEST-F10-09 / AC-F10-09: a screen that throws while rendering shows the error page, without technical detail", async () => {
    renderApp("/requests", <GoToNewRequest />);

    expect(await screen.findByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
    expect(screen.getByText("Please reload the page.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();

    const page = document.body.textContent ?? "";
    expect(page).not.toMatch(TECHNICAL);
    expect(page).not.toMatch(STACK);
    // The failed screen is gone, not half drawn.
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("TEST-F10-09 / AC-F10-09: going to another address leaves the error page", async () => {
    renderApp("/requests", <GoToNewRequest />);
    await screen.findByRole("heading", { name: "Something went wrong" });

    await userEvent.click(screen.getByRole("button", { name: "Test: go to New Request" }));

    expect(await screen.findByRole("heading", { name: "New Request" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Something went wrong" })).not.toBeInTheDocument();
    expect(currentPath()).toBe("/requests/new");
  });
});
