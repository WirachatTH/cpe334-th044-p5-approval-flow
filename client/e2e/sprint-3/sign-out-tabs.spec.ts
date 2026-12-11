import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// F-10 part F (contract §2.1, AC-F10-10; UAT finding X-03, #74): a sign-out in one tab clears the other tabs, also
// when another user then signs in. Two pages of one browser context share the session cookie, as two tabs do.
// Needs the API running on a seeded database, as in auth.spec.ts.

const PASSWORD = process.env.DEMO_USER_PASSWORD;
const PLOY = "ploy.requester@example.com";
const MINT = "mint.reviewer@example.com";

// A request of Ploy's with a title no other test uses. It is assigned to Korn, so it is not in Mint's inbox, and any
// sight of it on Mint's screens could only be data left from Ploy.
async function ployRequest(request: APIRequestContext): Promise<string> {
  const login = await request.post("/api/auth/login", { data: { email: PLOY, password: PASSWORD } });
  expect(login.status(), "Ploy signs in through the API").toBe(200);
  const reviewers = (await (await request.get("/api/reviewers")).json()).reviewers as Array<{ id: number; name: string }>;
  const korn = reviewers.find((r) => r.name === "Korn Thanakit")!;
  const title = `E2E sign-out tabs ${Date.now()}`;
  const res = await request.post("/api/requests", {
    data: { title, description: "Created by the end-to-end test.", amount: "120.00", assignedReviewerId: korn.id },
  });
  expect(res.status(), "Ploy submits a request").toBe(201);
  return title;
}

async function signIn(page: Page, email: string, home: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: home })).toBeVisible();
}

// The user comes back to the tab: it is brought to the front and the window gets focus.
async function returnTo(page: Page): Promise<void> {
  await page.bringToFront();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
}

test.beforeEach(() => {
  expect(PASSWORD, "DEMO_USER_PASSWORD must be set (it is read from server/.env for local runs)").toBeTruthy();
});

test("TEST-F10-10 / AC-F10-10 (a): a sign-out in one tab shows Login in the other, without the earlier data", async ({
  page,
  request,
}) => {
  const title = await ployRequest(request);
  const first = page;
  await signIn(first, PLOY, "My Requests");
  await expect(first.getByText(title)).toBeVisible();

  const second = await first.context().newPage();
  await second.goto("/requests");
  await expect(second.getByText(title)).toBeVisible();
  await second.getByRole("button", { name: "Log out" }).click();
  await expect(second.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await returnTo(first);
  await expect(first.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(first.getByText(title)).toHaveCount(0);
  await expect(first.getByText("Ploy Srisawat")).toHaveCount(0);
});

test("TEST-F10-10 / AC-F10-10 (b): after another user signs in, the other tab shows that user's start page", async ({
  page,
  request,
}) => {
  const title = await ployRequest(request);
  const first = page;
  await signIn(first, PLOY, "My Requests");
  await expect(first.getByText(title)).toBeVisible();

  const second = await first.context().newPage();
  await second.goto("/requests");
  await second.getByRole("button", { name: "Log out" }).click();
  await expect(second.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await signIn(second, MINT, "Review Inbox");

  await returnTo(first);
  await expect(first.getByRole("heading", { name: "Review Inbox" })).toBeVisible();
  await expect(first.getByText("Mint Chaiyaporn")).toBeVisible();
  // Ploy's name may rightly appear as the requester of other requests in Mint's inbox, so the check is her own
  // screen's data: the request assigned to Korn, and the address of her start page.
  await expect(first.getByText(title)).toHaveCount(0);
  await expect(first).toHaveURL(/\/reviews$/);
});
