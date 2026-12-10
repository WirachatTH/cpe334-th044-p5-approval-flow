import { expect, test, type Page } from "@playwright/test";

// F-10 part A (AC-F10-02): return, resubmission, second approval, filters, and the summary are used with the keyboard
// only, and the focus is visible at every stop. Only keys are pressed: nothing is clicked and no element is focused by
// the test. The request is made through the API in the setup. Needs the API running on a seeded database.

const PASSWORD = process.env.DEMO_USER_PASSWORD;

// What has the focus, and whether a person can see that it has it.
async function focused(page: Page): Promise<{ name: string; visible: boolean }> {
  return page.evaluate(() => {
    const e = document.activeElement as (HTMLElement & { labels?: NodeListOf<HTMLLabelElement> }) | null;
    if (!e || e === document.body) return { name: "(nothing)", visible: true };
    const label = e.labels && e.labels[0] ? e.labels[0].innerText : "";
    const style = getComputedStyle(e);
    return {
      name: `${e.tagName.toLowerCase()} ${(label || e.innerText || e.id || "").trim().replace(/\s+/g, " ")}`,
      visible: style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0,
    };
  });
}

async function tabTo(page: Page, pattern: RegExp, max = 60): Promise<void> {
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press("Tab");
    const at = await focused(page);
    expect(at.visible, `the focus is visible on "${at.name}"`).toBe(true);
    if (pattern.test(at.name)) return;
  }
  throw new Error(`${pattern} was not reached with Tab in ${max} presses; the focus is on "${(await focused(page)).name}"`);
}

async function press(page: Page, pattern: RegExp): Promise<void> {
  await tabTo(page, pattern);
  await page.keyboard.press("Enter");
}

async function signIn(page: Page, email: string, home: string) {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await tabTo(page, /^input Email/i);
  await page.keyboard.type(email);
  await tabTo(page, /^input Password/i);
  await page.keyboard.type(PASSWORD!);
  await press(page, /^button Sign in/i);
  await expect(page.getByRole("heading", { name: home })).toBeVisible();
}

// The page is loaded again first, so that Tab starts at its top.
async function signOut(page: Page) {
  await page.reload();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  await press(page, /^button Log out/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
}

// From a list: search the number with the filter bar, then follow its link.
async function openFromList(page: Page, number: string) {
  await tabTo(page, /^input Search number or title/);
  await page.keyboard.type(number);
  await page.keyboard.press("Enter");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await press(page, new RegExp(`^a ${number}$`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText(number);
}

test("TEST-F10-02 / AC-F10-02: return, resubmission, second approval, filters, and summary by keyboard", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  expect(PASSWORD, "DEMO_USER_PASSWORD must be set (it is read from server/.env for local runs)").toBeTruthy();
  const login = await request.post("/api/auth/login", { data: { email: "ploy.requester@example.com", password: PASSWORD } });
  expect(login.status(), "Ploy signs in through the API").toBe(200);
  const reviewers = (await (await request.get("/api/reviewers")).json()).reviewers as Array<{ id: number; name: string }>;
  const created = await request.post("/api/requests", {
    data: {
      title: `E2E keyboard ${Date.now()}`,
      description: "Created by the end-to-end test.",
      amount: "250000.00",
      assignedReviewerId: reviewers.find((r) => r.name === "Mint Chaiyaporn")!.id,
    },
  });
  expect(created.status(), "Ploy submits a request above the threshold").toBe(201);
  const number = (await created.json()).request.requestNumber as string;
  const status = page.getByRole("heading", { level: 1 });

  // Return.
  await signIn(page, "mint.reviewer@example.com", "Review Inbox");
  await openFromList(page, number);
  await tabTo(page, /^textarea Comment for the requester/);
  await page.keyboard.type("Please attach the quotation.");
  await press(page, /^button Return for changes/);
  await expect(page.getByText("Request returned.")).toBeVisible();
  await signOut(page);

  // Resubmission, with a filter by status on the way.
  await signIn(page, "ploy.requester@example.com", "My Requests");
  await tabTo(page, /^select Status/);
  // The list of statuses starts at "All"; "Returned" is the fourth after it.
  for (let i = 0; i < 4; i += 1) await page.keyboard.press("ArrowDown");
  await press(page, /^button Apply filters/);
  await expect(page).toHaveURL(/status=RETURNED/);
  await expect(page.getByRole("row").filter({ hasText: number })).toBeVisible();
  await press(page, /^button Clear filters/);
  await expect(page).not.toHaveURL(/status=/);
  await page.reload();
  await openFromList(page, number);
  await tabTo(page, /^input Amount \(THB\)/);
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("260000.00");
  await press(page, /^button Resubmit/);
  await expect(page.getByText("Request resubmitted.")).toBeVisible();
  await signOut(page);

  // First approval.
  await signIn(page, "mint.reviewer@example.com", "Review Inbox");
  await openFromList(page, number);
  await press(page, /^button Approve/);
  await expect(page.getByText("Request approved. A second approval is needed.")).toBeVisible();
  await signOut(page);

  // Second approval, by another reviewer.
  await signIn(page, "anan.reviewer@example.com", "Review Inbox");
  await openFromList(page, number);
  await press(page, /^button Approve/);
  await expect(status).toContainText("Approved");

  // The decided requests, then the summary with a period.
  await page.reload();
  await press(page, /^a Decided$/);
  await expect(page.getByRole("heading", { name: "Decided" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: number })).toBeVisible();
  await page.reload();
  await press(page, /^a Summary$/);
  await expect(page.getByRole("heading", { name: "Summary" })).toBeVisible();
  await tabTo(page, /^input From/);
  await page.keyboard.type("2026-01-01");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/from=2026-01-01/);
  await expect(page.getByRole("heading", { name: "Your decisions in this period" })).toBeVisible();
  await press(page, /^button Clear$/);
  await expect(page).not.toHaveURL(/from=/);
});
