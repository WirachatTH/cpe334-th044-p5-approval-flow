import { expect, type APIRequestContext, type Locator, type Page, type PlaywrightWorkerArgs } from "@playwright/test";

// The main screens of the product (F-10 contract §1.1), each with the data it needs, for the accessibility and layout
// checks. The requests are made through the API. Needs the API running on a seeded database, as in auth.spec.ts.

const PASSWORD = process.env.DEMO_USER_PASSWORD;

const EMAIL = {
  ploy: "ploy.requester@example.com",
  mint: "mint.reviewer@example.com",
  anan: "anan.reviewer@example.com",
} as const;
export type Who = keyof typeof EMAIL;

export async function signIn(request: APIRequestContext, who: Who) {
  const res = await request.post("/api/auth/login", { data: { email: EMAIL[who], password: PASSWORD } });
  expect(res.status(), `${who} signs in`).toBe(200);
}

export interface Data {
  // Waiting for Mint's decision.
  open: number;
  // Returned by Mint to Ploy.
  returned: number;
  // Approved once by Mint; waits for a second reviewer.
  waiting: number;
  // Rejected, with a title, a description, and a reason as long as allowed and without a space (UAT finding X-01).
  long: { id: number; title: string };
}

export async function makeData(playwright: PlaywrightWorkerArgs["playwright"], baseURL: string): Promise<Data> {
  expect(PASSWORD, "DEMO_USER_PASSWORD must be set (it is read from server/.env for local runs)").toBeTruthy();
  const ploy = await playwright.request.newContext({ baseURL });
  const mint = await playwright.request.newContext({ baseURL });
  await signIn(ploy, "ploy");
  await signIn(mint, "mint");
  const reviewers = (await (await ploy.get("/api/reviewers")).json()).reviewers as Array<{ id: number; name: string }>;
  const assignedReviewerId = reviewers.find((r) => r.name === "Mint Chaiyaporn")!.id;

  const submit = async (title: string, amount = "120.00", description = "Created by the end-to-end test.") => {
    const res = await ploy.post("/api/requests", { data: { title, description, amount, assignedReviewerId } });
    expect(res.status(), `Ploy submits "${title.slice(0, 30)}"`).toBe(201);
    return (await res.json()).request.id as number;
  };
  const act = async (id: number, action: "return" | "decision", data: object) => {
    const res = await mint.post(`/api/requests/${id}/${action}`, { data });
    expect(res.status(), `Mint: ${action}`).toBe(200);
  };

  const stamp = Date.now();
  const open = await submit(`E2E screens open ${stamp}`);
  const returned = await submit(`E2E screens returned ${stamp}`);
  await act(returned, "return", { comment: "Please add the model number." });
  const waiting = await submit(`E2E screens waiting ${stamp}`, "250000.00");
  await act(waiting, "decision", { decision: "APPROVE" });
  const title = `${stamp}`.padEnd(120, "W");
  const long = await submit(title, "999999.99", "D".repeat(2000));
  await act(long, "decision", { decision: "REJECT", category: "OTHER", reason: "R".repeat(1000) });

  await ploy.dispose();
  await mint.dispose();
  return { open, returned, waiting, long: { id: long, title } };
}

export interface Screen {
  name: string;
  // Who looks at it; nobody for a screen that needs no session.
  who: Who | null;
  path: (data: Data) => string;
  // Something that is there only once the screen has its data.
  loaded: (page: Page) => Locator;
}

const table = (page: Page) => page.getByRole("table");
const button = (name: string) => (page: Page) => page.getByRole("button", { name, exact: true });

export const SCREENS: Screen[] = [
  { name: "Login", who: null, path: () => "/login", loaded: button("Sign in") },
  { name: "My Requests", who: "ploy", path: () => "/requests", loaded: table },
  { name: "New Request", who: "ploy", path: () => "/requests/new", loaded: (page) => page.getByLabel("Title") },
  { name: "Request Detail with the resubmit form", who: "ploy", path: (d) => `/requests/${d.returned}`, loaded: button("Resubmit") },
  { name: "Summary of a requester", who: "ploy", path: () => "/summary", loaded: table },
  { name: "Not available", who: "ploy", path: () => "/reviews", loaded: (page) => page.getByText("This page is not available to you.") },
  { name: "Review Inbox", who: "mint", path: () => "/reviews", loaded: table },
  { name: "Request Detail with the decision panel", who: "mint", path: (d) => `/requests/${d.open}`, loaded: button("Approve") },
  { name: "Decided", who: "mint", path: () => "/reviews/decided", loaded: table },
  {
    name: "Summary of a reviewer",
    who: "mint",
    path: () => "/summary",
    loaded: (page) => page.getByRole("heading", { name: "Your decisions in this period" }),
  },
  { name: "Request Detail waiting for the second approval", who: "anan", path: (d) => `/requests/${d.waiting}`, loaded: button("Approve") },
];

export async function openScreen(page: Page, screen: Screen, data: Data) {
  if (screen.who) await signIn(page.request, screen.who);
  await page.goto(screen.path(data));
  await expect(screen.loaded(page)).toBeVisible();
}
