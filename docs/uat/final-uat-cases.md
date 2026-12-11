# Final Delivery: final user acceptance test (UAT) cases

> Version 0.4 (Issue #111), 2026-12-11, for TH-019. It follows the format of the Lab 6 cases (`docs/labs/lab-06/uat-cases.md`, v0.4).
> Contains no secret: the demo password is given privately.
> Expected results come from the contracts F-01 to F-10 and from the texts the client source actually shows
> (checked in `client/src` on `staging` `3e5fec1`). Every expected text in quotation marks is exact.
> The release under test is deployed (section 1). Our dry run on it is recorded in section 5.

## Version history

| Version | Date | Author | Change | Reason |
|---|---|---|---|---|
| 0.1 | 2026-12-11 | WirachatTH | First draft: Sprint 1 journeys re-run where later sprints changed them (R-01 to R-08), new cases for F-06 to F-10 (N-01 to N-08), and the throttle last (N-09) | Final Delivery Part D: re-test the affected journeys on the final version |
| 0.2 | 2026-12-11 | WirachatTH | Section 1: the deployed release (`v1.5.0-final`, `d93bac9`, revision `approval-flow-00012-sgx`); the test window and freeze from 15:00; KL-7 (a rare `500` when two decisions arrive together). No case changed | The release was deployed at 14:37, later than planned |
| 0.3 | 2026-12-11 | WirachatTH | Section 5: our dry run on `d93bac9`, every checked step as expected. KL-8: on a desktop, a word in a short column can break in the middle while a request with a long unbroken title is on the same page of a list. No case changed | Dry run on the deployed release, 17:36 to 17:52 |
| 0.4 | 2026-12-11 | WirachatTH | Section 5: its heading gives the real time of the dry run, after the handoff. KL-7: the two decisions come from one reviewer (for example two tabs), not two reviewers. N-08: NFR-11, NFR-12, NFR-13. Section 1: F-08 is a Sprint 3 feature. No case changed | Review of PR #112 by Menelaus122 |

---

## 1. Handoff

| Item | Value |
|---|---|
| Product | Approval Flow (TH-044_P5, Theme 5: Workflow & Approval System) |
| Scope accepted for test | The whole product: F-01 to F-05 (Sprint 1), F-06 return and resubmission, F-07 second approval (Sprint 2), F-08 filters, Decided and paging, F-09 summary, F-10 accessibility, layout, sign-in limit, error page, and sign-out across tabs (Sprint 3) |
| Release under test | Tag `v1.5.0-final`, commit `d93bac9`, Cloud Run revision `approval-flow-00012-sgx`, deployed on 2026-12-11 at 14:37 (UTC+7). The Login page and every signed-in screen show `Build d93bac9` |
| Previous release you tested | `v1.1.0-lab5` (`21b7135`), in Lab 6 |
| URL | `https://approval-flow-rdaxzekvca-as.a.run.app` |
| Browser | A current Chrome, Edge, Firefox or Safari. Cases N-06 and N-07 need two tabs and a narrow window (or a phone) |
| Test window | Friday 11 Dec 2026, from the handoff (about 15:00) to 18:00 (UTC+7). Priority 1 first |
| Deployment freeze | We do not change the deployed revision from the handoff to 18:00. If a critical defect forces a fix, we tell you the new build first, and you re-test only that case on it |
| How to report | The defect form of section 4.2, in the chat. For anything **critical** (section 1.4), message us at once |

### 1.1 Accounts (the shared password is given privately; it is never in this document)

| Label | Name | Email | Role |
|---|---|---|---|
| REQ-A | Ploy Srisawat | `ploy.requester@example.com` | REQUESTER |
| REQ-B | Nattapong Kaewdee | `nattapong.requester@example.com` | REQUESTER |
| REV-A | Mint Chaiyaporn | `mint.reviewer@example.com` | REVIEWER |
| REV-B | Korn Thanakit | `korn.reviewer@example.com` | REVIEWER |
| REV-C | Anan Wongsawat | `anan.reviewer@example.com` | REVIEWER (new since Lab 6) |

All data is synthetic.

### 1.2 Data, order, and cleanup

- Every case creates its own requests, so the cases are **independent**, except that **N-09 must run last** (it locks
  REQ-B's sign-in for up to 15 minutes).
- Start each request title with the case ID, your initials and the date, for example `N-01 AB 2026-12-11`.
- **Finding your request in a long list.** Lists show 20 requests a page. The Review Inbox is **oldest first**, so a new
  request is on its **last** page. Type its request number (or your title prefix) in **Search number or title** and
  press **Apply filters**; that is the quickest way, and it is part of what we want tested.
- There is no cleanup: decided requests and their history cannot be deleted by design (BR-13).
- To read a JSON answer of the API (R-06, R-07), signed in, paste the address into the same browser's address bar.

### 1.3 Limitations we declare before testing

| ID | Limitation | Why it is accepted |
|---|---|---|
| KL-1 | The error page (F-10 part E) appears only when a screen fails while it is drawn. A tester has no way to cause that, so it is not a UAT case | Covered by the automated test `TEST-F10-09` |
| KL-2 | The response-time target (NFR-14, under 500 ms at the 95th percentile) is measured separately, on a temporary service, not here | The timing run writes 1,000 requests; it must not touch the demo data |
| KL-3 | Not checked with a screen reader. On a phone the list rows are shown as blocks, and some browsers then stop announcing them as a table | Automated scan (axe, WCAG 2.1 AA) has 0 serious and 0 critical violations on every main screen |
| KL-4 | **Summary** with both dates empty counts all time; the page does not say so | Specified: F-09 §1.4 |
| KL-5 | A request cannot be deleted, and the reviewer cannot be changed on resubmission | Specified: BR-13, BR-16 |
| KL-6 | The Lab 6 limitation KL-1 (the sign-in limit counted per server instance) is **fixed**: the count is now shared. N-09 has no exception any more | F-10 part D |
| KL-7 | When two decisions on the same request arrive at the same moment (for example from two tabs of the assigned reviewer), the second should be told "This request has already been decided." In one local run of the automated tests, the second got an error (`500`) instead; 26 further runs did not repeat it, and the cause is not known. On screen this would read "Something went wrong. Please try again." | Under investigation. If you see it in R-08, report it with the time and the build, and reload the request to see which decision was stored |
| KL-8 | On a desktop, while a list page holds a request whose title has no spaces (as in N-08), the other columns can be squeezed so that a word breaks in the middle, for example the badge "Approve / d" or "Mint Chaiyapor / n". Nothing is hidden and the page does not scroll sideways | Found in our dry run (screenshot `LC-02-ploy-home.png`). Minor: the cause is the wrapping rule added for long texts (F-10 part B), and the fix waits until after the freeze. If you see it, record it in N-08 as a minor finding |

### 1.4 Severity (how we will triage what you report)

| Severity | Meaning | Examples |
|---|---|---|
| Critical | Data of another user can be seen or changed, a rule can be broken, or a main journey cannot be finished | REQ-B opens REQ-A's request; a requester approves; Submit always fails |
| Major | A feature gives a wrong result, but the main journeys still work | A filter misses matching requests; Summary adds wrongly |
| Minor | Wording, layout, or convenience | A message is unclear; a label wraps oddly |

---

## 2. Cases

Conventions: **Expected** is what you see; quoted wording is the exact text on screen. **Priority 1** cases must be run;
**Priority 2** if time allows. Estimated times assume you are signed in already.

| Case | Title | Priority | About |
|---|---|---|---|
| R-01 | Submit, approve, see the result (Lab 6 UAT-01, UAT-09) | 1 | 10 min |
| R-02 | Rejection needs a reason and a category (Lab 6 UAT-02, UAT-04) | 1 | 8 min |
| R-03 | Amount boundaries (Lab 6 UAT-03) | 2 | 6 min |
| R-04 | Text limits and special characters (Lab 6 UAT-05) | 2 | 5 min |
| R-05 | A requester cannot use reviewer functions (Lab 6 UAT-06) | 1 | 6 min |
| R-06 | Others cannot see a request (Lab 6 UAT-07) | 1 | 8 min |
| R-07 | Nobody approves their own request (Lab 6 UAT-08) | 1 | 6 min |
| R-08 | Two decisions at once (Lab 6 UAT-10) and sign-in (Lab 6 UAT-11) | 2 | 8 min |
| N-01 | Return for changes and resubmit (F-06) | 1 | 12 min |
| N-02 | Second approval above 100,000.00 THB (F-07) | 1 | 12 min |
| N-03 | The second reviewer rejects (F-07) | 2 | 6 min |
| N-04 | Filters, paging, and addresses (F-08) | 1 | 12 min |
| N-05 | Decided list (F-08) | 1 | 5 min |
| N-06 | Summary (F-09) | 1 | 10 min |
| N-07 | Sign-out in one tab clears the other (F-10 F) | 1 | 6 min |
| N-08 | Phone and tablet sizes, long text, keyboard (F-10 A, B) | 1 | 12 min |
| N-09 | Sign-in limit (F-10 D) — **run last** | 1 | 5 min |

Priority 1 alone is about 2 hours.

### R-01 Submit, approve, see the result
- **Purpose:** The main journey still works end to end on the final version, and the result is stored.
- **Requirements / AC:** FR-01, FR-04 to FR-08, BR-13; AC-F03-15, AC-F04-13, AC-F04-20, AC-F08 (search)
- **Roles:** REQ-A, REV-A, REQ-A
- **Inputs:** title `R-01 <initials> <date>`; description `Two monitors for the lab`; amount `1250.50`; reviewer Mint Chaiyaporn; approval reason `Within budget`

| # | Action | Expected |
|---|---|---|
| 1 | Sign in as REQ-A | Lands on **My Requests**. Menu: My Requests, New Request, Summary; no Review Inbox, no Decided |
| 2 | **New Request**: enter the inputs, choose Mint, press **Submit request** | Detail page with "Request REQ-nnnnnn submitted." Status **Submitted**, reviewer Mint, history line Submitted. Write down the number |
| 3 | Open **My Requests** | The request is first (newest first), amount `1,250.50`, status "Submitted" |
| 4 | Log out. Sign in as REV-A | Lands on **Review Inbox**. Menu: Review Inbox, Decided, My Requests, New Request, Summary |
| 5 | Type the request number in **Search number or title**, press **Apply filters** | Only that request is listed, with requester Ploy and the amount |
| 6 | Open it. Type `Within budget`, press **Approve** | "Request approved." Status **Approved**; Decision section "Approved by Mint Chaiyaporn · <date, time>" and the reason; the decision panel is gone |
| 7 | Log out. As REQ-A open the request, then reload the page | Status Approved, reason `Within budget`, history Submitted then Approved; the same after the reload |

### R-02 Rejection needs a reason and a category
- **Purpose:** A rejection cannot be recorded without a reason of at least 10 characters and a category; an approval needs neither. (Changed since Lab 6: the category and the 10-character minimum are new.)
- **Requirements / AC:** BR-12, FR-09; AC-F04-05, AC-F04-06, AC-F04-17
- **Roles:** REQ-A, REV-A. **Inputs:** two requests to Mint, `R-02a <initials> <date>` (amount `8000`) and `R-02b <initials> <date>` (amount `300`)

| # | Action | Expected |
|---|---|---|
| 1 | As REV-A open R-02a. Leave the reason empty, choose no category, press **Reject** | "Enter a reason to reject this request." beneath the reason and "Choose a rejection category." beneath the category; nothing is sent |
| 2 | Type `Too high` (8 characters), choose **Budget not available**, press **Reject** | "Reason must be at least 10 characters." |
| 3 | Type `Please get a second quotation.`, keep the category, press **Reject** | "Request rejected." Status **Rejected**; "Category: Budget not available" and the reason are shown |
| 4 | Open R-02b, leave the reason empty, press **Approve** | "Request approved." (a reason is optional for an approval) |
| 5 | As REQ-A open R-02a | Status Rejected, the category, the reason; history Submitted then Rejected |

### R-03 Amount boundaries (Priority 2; unchanged since Lab 6)
- **Purpose:** The amount rule still holds at both ends. **AC:** BR-04; AC-F03-05, AC-F03-16. **Role:** REQ-A

| Amount typed | Expected |
|---|---|
| (empty) | "Enter an amount." |
| `abc` and `12.345` | "Enter the amount as a number, for example 1250.50." |
| `0` | "Enter an amount greater than 0." |
| `1000000.01` | "Enter an amount of at most 1,000,000.00 THB." |
| `0.01` and `1000000.00` | Accepted: "Request REQ-… submitted." |

### R-04 Text limits and special characters (Priority 2; unchanged since Lab 6)
- **Purpose:** Limits hold and special characters are shown as text. **AC:** BR-05; AC-F03-06, AC-F03-21. **Role:** REQ-A

| Input | Expected |
|---|---|
| A title of 121 characters | "Title must be 120 characters or fewer." |
| Title `<script>alert(1)</script>`, description `<img src=x onerror=alert(1)>`, amount `10`, reviewer Mint | Accepted. Both strings appear as literal text in My Requests and the detail. No pop-up |

### R-05 A requester cannot use reviewer functions
- **Purpose:** Reviewer screens and API calls, including the new ones, are refused to a requester and to a visitor.
- **Requirements / AC:** BR-01, BR-09, FR-10; AC-F02-01, AC-F02-03, AC-F02-11
- **Role:** REQ-A, then no session

| # | Action | Expected |
|---|---|---|
| 1 | As REQ-A open `<URL>/reviews` and `<URL>/reviews/decided` | "This page is not available to you." for both, with no list |
| 2 | Open `<URL>/api/reviews/inbox` and `<URL>/api/reviews/decided` | JSON with `FORBIDDEN` (status 403), no request data |
| 3 | Open **Summary** | Allowed. No "Your decisions in this period" section (that part is for reviewers) |
| 4 | Log out. Open `<URL>/summary` | The sign-in page, no data |
| 5 | Open `<URL>/api/reports/summary` and `<URL>/api/requests/mine` | JSON with `UNAUTHENTICATED` (status 401) for both |

### R-06 Others cannot see a request
- **Purpose:** A user who is not entitled cannot read a request, in the detail, the lists, or the summary.
- **Requirements / AC:** BR-08, BR-09, BR-18, NFR-02; AC-F03-11, AC-F04-09, AC-F09-04, AC-F09-05
- **Roles:** REQ-A, REQ-B, REV-B. **Inputs:** a request `R-06 <initials> <date>` from REQ-A to Mint, amount `777.77`; write down its address `/requests/<id>`

| # | Action | Expected |
|---|---|---|
| 1 | Before step 2, as REQ-B open **Summary**, set From and To to today, press **Apply**; write down the Total | A table of five statuses and a Total |
| 2 | As REQ-A submit the request | "Request REQ-… submitted." |
| 3 | As REQ-B reload **Summary** (same dates) | The Total is unchanged: REQ-A's request is not counted |
| 4 | As REQ-B search the request number in **My Requests** | "No requests match these filters." |
| 5 | As REQ-B open `<URL>/requests/<id>` and `<URL>/api/requests/<id>` | "This request is not available to you."; JSON `NOT_FOUND` (status 404) with no data |
| 6 | As REV-B (not assigned) search the number in **Review Inbox**, then open `<URL>/requests/<id>` | Not listed; "This request is not available to you." |
| 7 | As REV-A (assigned) open it | It opens, with the decision panel |

### R-07 Nobody approves their own request
- **Purpose:** A reviewer cannot pick or decide their own request. **AC:** BR-06, BR-10; AC-F03-08, AC-F04-16
- **Roles:** REV-A, REV-B

| # | Action | Expected |
|---|---|---|
| 1 | As REV-A open **New Request**, open the Reviewer list | Mint is **not** listed; Korn and Anan are |
| 2 | Submit `R-07 <initials> <date>` (amount `500`) to Korn; open its detail | Status Submitted, **no** decision panel and no Return panel; it is not in Mint's Review Inbox |
| 3 | As REV-B search its number in the Review Inbox and open it | Listed; the decision panel is shown |

### R-08 Two decisions at once, and sign-in (Priority 2)
- **Purpose:** Only the first of two colliding decisions counts; sign-in behaves as in Lab 6. **AC:** BR-11, BR-14; AC-F04-11, AC-F01-02 to -04
- **Roles:** REV-A in two tabs, then anyone

| # | Action | Expected |
|---|---|---|
| 1 | Make `R-08 <initials> <date>` to Mint. As REV-A open it in two tabs; approve in tab 1 | "Request approved." |
| 2 | In tab 2, without reloading, type a reason of 10+ characters, pick a category, press **Reject** | "This request has already been decided." The page shows **Approved**; no panel |
| 3 | Log out. Sign in with email `PLOY.Requester@Example.COM ` (capitals, trailing space) and the right password | Signed in as Ploy |
| 4 | Log out. Sign in as Ploy with a wrong password; then with an unknown email | "Email or password is incorrect." both times, the same text |

### N-01 Return for changes and resubmit (F-06)
- **Purpose:** A reviewer can send a request back with a comment, the requester can edit and resubmit it, and the history keeps every step.
- **Requirements / AC:** FR-13, FR-14, BR-16; AC-F06-01, -07, -08, -16, -19, -21, -23, -24
- **Roles:** REQ-A, REV-A, REQ-A, REV-A. **Inputs:** `N-01 <initials> <date>`, description `Projector`, amount `4500`, reviewer Mint

| # | Action | Expected |
|---|---|---|
| 1 | As REQ-A submit the request | "Request REQ-… submitted." |
| 2 | As REV-A open it. In **Return for changes**, leave the comment empty and press **Return for changes** | "Enter a comment to return this request." beneath the field; nothing is sent |
| 3 | Type `Please attach the model and a cheaper option.`, press **Return for changes** | "Request returned." Status **Returned**; no decision panel and no Return panel |
| 4 | Open the **Review Inbox**, search the number | Not listed |
| 5 | As REQ-A open the request | Status **Returned**; Decision section "Returned by Mint Chaiyaporn · …" and the comment. An **Edit and resubmit** form, filled with the current values, and "Reviewer: Mint Chaiyaporn (cannot be changed)" |
| 6 | Change the amount to `0` and press **Resubmit** | "Enter an amount greater than 0." beneath Amount; nothing is sent |
| 7 | Change the amount to `3900`, the description to `Projector, model X200`, press **Resubmit** | "Request resubmitted." Status **Submitted**; the **same** request number and reviewer; the form is gone |
| 8 | As REV-A search the number in the inbox | Listed again, amount `3,900.00` |
| 9 | Approve it. As REQ-A open it and reload | Status Approved. History in order: Submitted, Returned (with the comment), Resubmitted, Approved |

### N-02 Second approval above 100,000.00 THB (F-07)
- **Purpose:** A request above 100,000.00 THB needs two different reviewers; at exactly 100,000.00 one is enough.
- **Requirements / AC:** FR-15, BR-17; AC-F07-01, -02, -03, -06, -10, -11, -18, -19
- **Roles:** REQ-A, REV-A, REV-B, REQ-B, REQ-A. **Inputs:** `N-02a <initials> <date>` amount `100000.00`, and `N-02b <initials> <date>` amount `250000.00`, both to Mint

| # | Action | Expected |
|---|---|---|
| 1 | As REV-A approve N-02a | "Request approved." Status **Approved** (one approval is enough at exactly 100,000.00) |
| 2 | As REV-A approve N-02b with the reason `Within the project budget` | "Request approved. A second approval is needed." Status **Awaiting second approval**; Decision section "First approval by Mint Chaiyaporn · …"; "Waiting for a second reviewer."; no decision panel for Mint |
| 3 | As REV-A search N-02b's number in the Review Inbox | Not listed (Mint cannot give the second approval) |
| 4 | As REQ-B open `<URL>/requests/<id of N-02b>` | "This request is not available to you." |
| 5 | As REV-B search the number in the Review Inbox | Listed, with a "Second approval" label beside the title |
| 6 | Open it | The first approval by Mint is shown **above** the decision panel |
| 7 | Press **Approve** | "Request approved." Status **Approved** |
| 8 | As REQ-A open N-02b and reload | Status Approved. History: Submitted, First approval (Mint, with the reason), Approved (Korn) |

### N-03 The second reviewer rejects (F-07, Priority 2)
- **Purpose:** The second reviewer can reject, with the same rules as any rejection. **AC:** AC-F07-04
- **Roles:** REQ-A, REV-A, REV-C. **Inputs:** `N-03 <initials> <date>`, amount `150000`, to Mint

| # | Action | Expected |
|---|---|---|
| 1 | REV-A approves it | "Request approved. A second approval is needed." |
| 2 | As REV-C open it, press **Reject** with an empty reason | "Enter a reason to reject this request." and "Choose a rejection category." |
| 3 | Reason `Not allowed this quarter.`, category **Not allowed by policy**, **Reject** | "Request rejected." Status Rejected. History ends First approval, Rejected |

### N-04 Filters, paging, and addresses (F-08)
- **Purpose:** The list filters find the right requests, refuse invalid input, survive a reload, and paging works.
- **Requirements / AC:** FR-16, FR-17; AC-F08 (filters, paging)
- **Role:** REQ-A. The pager appears only when there is more than one page (more than 20 requests). If My Requests has one page, try the Review Inbox of REV-A; if that has one page too, mark steps 1 and 2 NOT RUN

| # | Action | Expected |
|---|---|---|
| 1 | Open **My Requests** | Under the list "Page 1 of N" with **Previous** (disabled) and **Next** |
| 2 | Press **Next**, then **Previous** | Page 2 shows other requests; back on page 1 the first list again |
| 3 | Type `R-0` in **Search number or title**, **Apply filters** | Only requests whose number or title contains `R-0` (yours from these cases) |
| 4 | Also choose **Status: Approved**, **Apply filters** | Only approved ones among them |
| 5 | Reload the page; copy the address into a new tab | The same filters are filled in and the same list is shown in both |
| 6 | **Submitted from** `2026-13-01` | "Enter a date as YYYY-MM-DD." beneath the field; nothing is sent |
| 7 | **Submitted from** `2026-12-11`, **Submitted to** `2026-12-01` | "The end date is before the start date." |
| 8 | **Minimum amount** `5000`, **Maximum amount** `100`, dates cleared | "The maximum is below the minimum." |
| 9 | Search `zzz-no-such-title` | "No requests match these filters." |
| 10 | **Clear filters** | All fields empty; the full list again, page 1 |

### N-05 Decided list (F-08)
- **Purpose:** A reviewer sees the requests they decided, with their own decision, newest first. **AC:** AC-F08 (Decided)
- **Role:** REV-A (after R-01, R-02, N-01, N-02)

| # | Action | Expected |
|---|---|---|
| 1 | Open **Decided** | A list with columns Number, Title, Requester, Amount (THB), Current status, Your decision, Decided on; your most recent decision first |
| 2 | Find N-02b | "Your decision" reads **First approval**; "Current status" reads **Approved** (after Korn's approval) |
| 3 | Find R-02a | "Your decision" **Rejected** |
| 4 | Search R-07's number (submitted by Mint to Korn) | "No requests match these filters." (Mint did not decide it) |

### N-06 Summary (F-09)
- **Purpose:** The summary counts and adds only what the user may see, for a period, and a reviewer sees their own decisions.
- **Requirements / AC:** FR-18, BR-18; AC-F09-01, -06, -07, -09, -10 to -13
- **Roles:** REQ-A, REV-A

| # | Action | Expected |
|---|---|---|
| 1 | As REQ-A open **Summary**, From and To = today, **Apply** | A table with rows Submitted, Awaiting second approval, Returned, Approved, Rejected, and Total; columns Requests and Total amount (THB). No "Your decisions" section |
| 2 | Check the Approved row against **My Requests** filtered by Status Approved and today's dates | The same number |
| 3 | Reload the page | The same dates in the fields (they are in the address) and the same numbers |
| 4 | From `2030-01-01`, To `2030-01-31`, **Apply** | "No requests in this period." and every row 0 and `0.00` |
| 5 | From `2026-12-11`, To `2026-12-01` | "The end date is before the start date." |
| 6 | As REV-A open **Summary** for today; write down "Approved: n" | A section "Your decisions in this period" with "Approved: n" and "Rejected: m" |
| 7 | Make and approve one more request to Mint (amount `120`), reload Summary | "Approved: n+1"; the Approved row has one more request and 120.00 more |
| 8 | **Clear** | Both fields empty; the numbers for all time |

### N-07 Sign-out in one tab clears the other (F-10 F; UAT finding X-03 from Lab 6)
- **Purpose:** After a sign-out in one tab, another open tab shows no data of the user who left.
- **Requirements / AC:** AC-F10-10
- **Roles:** REQ-A, then REV-A, in two tabs of one browser

| # | Action | Expected |
|---|---|---|
| 1 | Sign in as REQ-A. Open **My Requests** in tab 1 and tab 2 | The same list in both |
| 2 | In tab 2 press **Log out**. Switch to tab 1 | Tab 1 shows **Sign in**, without Ploy's name or requests (within a moment of switching) |
| 3 | Sign in as REQ-A again in both tabs. In tab 2 log out and sign in as REV-A. Switch to tab 1 | Tab 1 shows Mint's **Review Inbox** and the name "Mint Chaiyaporn"; nothing of Ploy's list |

### N-08 Phone and tablet sizes, long text, keyboard (F-10 A, B; UAT finding X-01 from Lab 6)
- **Purpose:** The screens fit a phone and a tablet, long words wrap, and the main actions work with the keyboard only.
- **Requirements / AC:** NFR-11, NFR-12, NFR-13; AC-F10-02, -03, -04
- **Roles:** REQ-A, REV-A. **Inputs:** a request with a title of 120 letters `A` without spaces, and a description of 500 letters `B` without spaces, amount `50`, to Mint

| # | Action | Expected |
|---|---|---|
| 1 | Submit the long request. Open My Requests and its detail in a window about 390 px wide (a phone, or the browser's device view) | No sideways scrolling of the page. In the list each request is a block with the column name before each value. The long title and description wrap inside the screen |
| 2 | The same at about 820 px wide (tablet) and on a normal desktop window | No sideways scrolling; no button or field cut off |
| 3 | At phone width open Review Inbox (REV-A), Decided, New Request, Summary | The same: nothing wider than the screen; the menu and **Log out** can be reached |
| 4 | Desktop width, **keyboard only** (Tab, Shift+Tab, Enter, Space, arrow keys): as REV-A open the long request from the inbox and approve it | Every control can be reached; the focused control always has a visible outline; "Request approved." |
| 5 | Keyboard only: as REQ-A create a request and as REV-A return it, as in N-01 steps 1 to 3 | The same results as N-01, without the mouse |

### N-09 Sign-in limit (F-10 D) — run last
- **Purpose:** Repeated wrong passwords for one account are refused for a while, on every server instance, without blocking other accounts.
- **Requirements / AC:** NFR-05; AC-F01-07, AC-F01-16, AC-F10-06
- **Role:** REQ-B only (a lock lasts up to 15 minutes; do not use an account you still need)

| # | Action | Expected |
|---|---|---|
| 1 | Sign in as REQ-B with a wrong password six times in a row | The first five: "Email or password is incorrect." The sixth: "Too many sign-in attempts. Try again in N minutes." Any whole N from 1 to 15 is correct; "1 minute" when N is 1 |
| 2 | At once sign in as REQ-B with the **correct** password | Still "Too many sign-in attempts. …" |
| 3 | Open a private (incognito) window and sign in there as REQ-B with the correct password | Also refused: the count belongs to the account, not to the browser |
| 4 | Sign in as REQ-A | Allowed |

Changed from Lab 6: the sixth attempt must **always** be refused now. If it is not, that is a defect (see KL-6).

---

## 3. Coverage

| Category (handout) | Cases |
|---|---|
| Normal domain journey | R-01, N-01, N-02, N-06 |
| Business rule / boundary | R-02, R-03, R-04, R-07, N-02 (100,000.00), N-04 |
| Forbidden role / ownership | R-05, R-06, N-02 step 4, N-05 step 4 |
| State / history / persistence | R-01 step 7, R-08, N-01 step 9, N-02 step 8, N-06 step 3 |
| New since Lab 6 | N-01 to N-09 |
| Lab 6 findings re-tested | X-01 (long text): N-08; X-03 (other tab): N-07 |

## 4. Forms (same as Lab 6)

### 4.1 Execution record

| Case ID | Tester | Date and time | Build shown in the footer | Inputs used | Actual result | PASS / FAIL / BLOCKED / NOT RUN | Evidence (screenshot) |
|---|---|---|---|---|---|---|---|

### 4.2 Defect report

| Field | Value |
|---|---|
| Reporter / date and time | |
| Build shown in the footer | |
| Case and step | |
| Steps to reproduce | |
| Expected result | |
| Actual result | |
| Severity (section 1.4) and why | |
| Defect, or a request for something new? | |
| Evidence | |

### 4.3 Triage (filled in by TH-044_P5)

| Finding | Classification (accepted defect / duplicate / not a defect / enhancement) | Reason, tied to the contract | Severity | Owner | Fix and release | Re-test by TH-019 |
|---|---|---|---|---|---|---|

### 4.4 Final decision (written by TH-019 only)

| Field | Value |
|---|---|
| Decision | Accepted / Accepted with documented limitations / Not accepted |
| Build tested | |
| Tester names | |
| Date | |
| Conditions and limitations | |

## 5. Our dry run on the release (TH-044_P5, Friday 17:36 to 17:52, on `d93bac9`)

Planned before the handoff; it was run after it, while TH-019 was testing. Run on the release itself, signed in, in a browser. A wrong expected text here would make TH-019 report a false defect.
Do at least R-01, R-02 step 2, N-01 steps 2 to 7, N-02 steps 1 and 2, N-06 step 4, N-07 step 2, and N-09 on an
**unknown email** (not on a demo account). Record each in this table; correct the case text if it is wrong, and raise
the version.

| Case and step | Who | Time | Build | Matches the expected result? | Correction (version) |
|---|---|---|---|---|---|
| Live check: footer on the Login page | WirachatTH | 17:36 | `d93bac9` | Yes: "Build d93bac9". Screenshot `LC-01-footer-build.png` | none |
| Live check: Ploy signs in; menu | WirachatTH | 17:36 | `d93bac9` | Yes: My Requests; menu My Requests, New Request, Summary. Screenshot `LC-02-ploy-home.png`, which also shows KL-8 | none (KL-8 added, v0.3) |
| Live check: Mint signs in; menu | WirachatTH | 17:37 | `d93bac9` | Yes: Review Inbox; menu Review Inbox, Decided, My Requests, New Request, Summary. Screenshot `LC-03-mint-home.png` | none |
| N-09 step 1, on an **unknown email** | WirachatTH | 17:38 | `d93bac9` | Yes: five times "Email or password is incorrect.", the sixth "Too many sign-in attempts. Try again in N minutes." Screenshot `LC-04-throttle.png` | none |
| N-09 step 4 (another account still signs in), and a correct password after one wrong one | WirachatTH | 17:38 | `d93bac9` | Yes: Ploy signed in at once; one "Email or password is incorrect.", then signed in. No screenshot | none |
| R-01 steps 2 to 7 | WirachatTH | 17:41 | `d93bac9` | Yes, also after the reload. Screenshot `DR-01-approved-after-reload.png` | none |
| R-02 steps 1 and 2 | WirachatTH | 17:43 | `d93bac9` | Yes: both empty-field messages, then "Reason must be at least 10 characters." Screenshot `DR-02-reject-messages.png` | none |
| N-01 steps 2 to 7 | WirachatTH | 17:47 | `d93bac9` | Yes: "Request returned.", the Returned decision for Ploy, the Edit and resubmit form, "Request resubmitted." with the same number. Screenshots `DR-03-returned-ploy-view.png`, `DR-04-resubmitted.png` | none |
| N-02 steps 1 and 2 | WirachatTH | 17:49 | `d93bac9` | Yes: 100,000.00 Approved at once; 250,000.00 "Request approved. A second approval is needed.", "First approval by Mint Chaiyaporn", "Waiting for a second reviewer." Screenshot `DR-05-second-approval-waiting.png` | none |
| N-06 step 4 | WirachatTH | 17:50 | `d93bac9` | Yes: "No requests in this period." and every row 0 and 0.00. Screenshot `DR-06-summary-empty.png` | none |
| N-06 steps 1 and 2 | WirachatTH | 17:51 | `d93bac9` | Yes. Today, as Ploy: 21 requests, 1,968,134.29; the rows add up to the Total. My Requests with the same two dates shows "Page 2 of 2" and 21 requests. The number is high because every tester of the day uses Ploy's account. Screenshot `DR-07-summary-today.png` | none |
| N-07 step 2 | WirachatTH | 17:52 | `d93bac9` | Yes: the first tab showed Sign in, without Ploy's data. Screenshot `DR-08-tab-signed-out.png` | none |

Times are UTC+7, when each screenshot was saved. The screenshots are kept by the team for the Final Delivery report.
