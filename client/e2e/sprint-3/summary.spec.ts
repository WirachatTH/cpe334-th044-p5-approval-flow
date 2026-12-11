import { expect, test, type APIRequestContext } from "@playwright/test";

// F-09 end-to-end (contract §3, AC-F09-13): Ploy submits, Mint approves, and Mint's Summary includes the approval,
// also after a reload. The request and the decision are made through the API. Needs the API running on a seeded
// database, as in auth.spec.ts. Other journeys may approve requests at the same time, so the count is "at least".

const PASSWORD = process.env.DEMO_USER_PASSWORD;

async function signIn(request: APIRequestContext, email: string) {
  const res = await request.post("/api/auth/login", { data: { email, password: PASSWORD } });
  expect(res.status(), `${email} signs in through the API`).toBe(200);
}

test("TEST-F09-13 / AC-F09-13: an approval shows in the summary of the reviewer", async ({ page, playwright, baseURL }) => {
  expect(PASSWORD, "DEMO_USER_PASSWORD must be set (it is read from server/.env for local runs)").toBeTruthy();
  const ploy = await playwright.request.newContext({ baseURL });
  const mint = await playwright.request.newContext({ baseURL });
  await signIn(ploy, "ploy.requester@example.com");
  await signIn(mint, "mint.reviewer@example.com");

  const summary = await mint.get("/api/reports/summary");
  expect(summary.status(), "the summary of the reviewer").toBe(200);
  const before = (await summary.json()).myDecisions.approved as number;

  const reviewers = (await (await ploy.get("/api/reviewers")).json()).reviewers as Array<{ id: number; name: string }>;
  const submitted = await ploy.post("/api/requests", {
    data: {
      title: `E2E summary ${Date.now()}`,
      description: "Created by the end-to-end test.",
      amount: "120.00",
      assignedReviewerId: reviewers.find((r) => r.name === "Mint Chaiyaporn")!.id,
    },
  });
  expect(submitted.status(), "Ploy submits a request").toBe(201);
  const id = (await submitted.json()).request.id as number;
  const decided = await mint.post(`/api/requests/${id}/decision`, { data: { decision: "APPROVE" } });
  expect(decided.status(), "Mint approves it").toBe(200);

  await page.goto("/login");
  await page.getByLabel("Email").fill("mint.reviewer@example.com");
  await page.getByLabel("Password").fill(PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Review Inbox" })).toBeVisible();
  await page.getByRole("navigation").getByRole("link", { name: "Summary" }).click();

  const shown = async () => {
    const text = await page.getByText(/^Approved: \d+$/).innerText();
    return Number(text.replace("Approved: ", ""));
  };
  await expect(page.getByRole("heading", { name: "Your decisions in this period" })).toBeVisible();
  expect(await shown()).toBeGreaterThanOrEqual(before + 1);
  await expect(page.getByRole("rowheader", { name: "Total", exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Your decisions in this period" })).toBeVisible();
  expect(await shown()).toBeGreaterThanOrEqual(before + 1);

  await ploy.dispose();
  await mint.dispose();
});
