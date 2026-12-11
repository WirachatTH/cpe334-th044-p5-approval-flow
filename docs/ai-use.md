# AI-use declaration

> For Deliverable 1 (Part F), Lab 5, and the later assessments up to the Final Delivery. Each member writes their own
> entries; the other member reviews them.
> The rules for agents are in [`AGENTS.md`](../AGENTS.md) and [`CLAUDE.md`](../CLAUDE.md): AI use is declared here,
> not in commit trailers or PR footers. Full prompt transcripts are not included.
> Status: both members' entries written (15 Nov 2026). WirachatTH's entries were drafted with Claude Code and checked by WirachatTH. Menelaus122's review of these entries was AI-assisted. Menelaus122's entries were extended on 22 Nov 2026 to cover 15 to 22 Nov, and on 10 Dec 2026 to cover 23 Nov to 10 Dec.

## How AI was used, in short

- **Tool:** Claude Code (Anthropic's command-line agent), run by Menelaus122 on their own computer, in this repository, with the
  team's rules loaded from `AGENTS.md`. It read the course handouts, wrote documents, tests, and code, ran the commands, and wrote
  the PR texts.
- **Who decided and checked:** the member set each task, kept the contract-first order (contract, failing test, passing code) as
  separate commits, read the results, and answered the reviews. The other member reviewed every PR; they used an AI tool for those reviews and read the result again themselves, as they
  state in their own section, so an independent human check of the AI's output is not claimed. No PR was approved or merged by
  an agent, and no agent changed a ruleset, billing, IAM, or any GCP resource.
- **Secrets:** no password, token, key, or connection string was typed or pasted into a prompt. `.env` files stay local and
  git-ignored, and the agent was told never to print them; values from them were used through shell variables and never displayed.
  This file contains no secret and no personal data beyond the GitHub names.

## Menelaus122 (Member B)

| Period | Tool | Task (Issue / PR) | How I verified the result |
|---|---|---|---|
| 14 Nov 2026 | Claude Code | Repository hygiene, PR template, `AGENTS.md` / `CLAUDE.md` (#2, #15; PRs #13, #14, #17) | Read every file before committing; `git status` and `git diff --staged` before each commit; review by WirachatTH (AI-assisted, see their section) |
| 14 Nov | Claude Code | SRS (#3, PR #22), system SDS (#4, PRs #18, #20), Product Definition of Done (#7, PR #25) | Checked against the course handouts; edited by me; the reviews by WirachatTH (AI-assisted, see their section) asked for specific revisions that became SRS v0.3 and SDS v0.4 |
| 14 Nov | Claude Code | Sprint 1 contracts F-01 to F-05 with AC and STS (#7; PRs #19, #21, #23, #24, #26) | Each AC has exactly one TEST (101 and 101, checked by a script); revised after the reviews, each revision with a version-history row |
| 14 to 15 Nov | Claude Code | F-05 foundation, Prisma schema, seed, health and readiness (#8, PR #27) | Contract, then failing tests (red), then code (green); full server suite run on a real PostgreSQL; review by WirachatTH (AI-assisted, see their section) |
| 15 Nov | Claude Code | F-01 / F-02 authentication and access control (#9, PR #28) | Red then green for each; server, client, and Playwright suites run (counts are in the PR); review by WirachatTH (AI-assisted, see their section) |
| 15 Nov | Claude Code | F-03 submit and view requests (#10, PR #29) and F-04 review decision (#11, PR #30) | Red then green; the 20-round concurrency test; a temporary log (not committed) to prove the race is decided by the conditional update; review by WirachatTH (AI-assisted, see their section) |
| 15 Nov | Claude Code | Part B features and traceability (#5, PR #31); release journeys (#12, PR #32); follow-ups (PR #36) | The AC to TEST to result table is generated from the contracts and from the test reports, not typed; the journeys were repeated 3 times; review by WirachatTH (AI-assisted, see their section) |
| 15 Nov | Claude Code | Lab 5: production image and serving the UI from the API (#33, PR #37), CI workflow (#34, PR #38), deploy scripts and Lab 5 documentation (#35, PR #39) | Tests first for the one code change; a fresh clone was built and run in containers; the CI run on each PR; the deploy scripts only against local stubs. Nothing has been run on Google Cloud |
| 14 to 15 Nov | Claude Code | GitHub board moves, Issue closing, PR descriptions | Compared with the real state on GitHub; the descriptions follow the PR template and state what was not verified |
| 15 Nov | Claude Code | Reviews of WirachatTH's pull requests: the plan (Issue #6, PRs #48 and #50) and the AI-use entries (Issue #16, PRs #49 and #51) | Claude Code read each diff and checked the claims against GitHub and the repository (`gh pr view`, `gh api`, `git log`, counts of pull requests, lines, and files). I read the findings again, chose what to post, and posted the reviews myself; the reviews of #48 and #49 asked for changes that became #50 and #51. I did not run the test suites, because each PR changes one document. No agent approved or merged anything |
| 15 Nov | Claude Code | Follow-ups to WirachatTH's reviews of #37 and #39 (PRs #41 and #42), and the fix to the deploy workflow after its first run on `main` failed (Issue #35, PR #47) | The one change to F-05 (AC-F05-28) went contract, failing test, then code. The deploy changes were run only against local stubs and the offline script tests. For #47 I read the log of the failed run (43693826837) to find the cause before changing anything, and the old workflow failed the new test before the fix |
| 15 Nov | Claude Code | The timing of the Sprint 3 contracts in `features.md` and `traceability.md` (PR #52, part of #5) | Compared the wording with `plan.md` section 3; only wording changed, no sprint allocation and no result |
| 16 Nov | Claude Code | Reviews of WirachatTH's pull requests #55, #56, and #57 (the sync of `main`, the build footer, and the footer tests; Issue #35) | Claude Code read each diff and checked the claims against GitHub and the repository. For #56 it ran the red and the green commits and the client suite; for #57 it changed the code to test the two limits of the footer value (a mutation) and ran the tests. I read the findings again, chose what to post, and posted the reviews myself. No agent approved or merged anything |
| 16 Nov | Claude Code | The record of the first deployment and the footer ACs (PR #58, part of #35): `deployment.md` and section 5 of `traceability.md` | Every name, digest, and revision was read from the run log (`gh run view --log`). Read-only requests to the live URL: health, readiness, and two requests without a cookie (401); no sign-in. A search of the diff for `password`, `secret`, `token`, and `private/`. WirachatTH asked for changes (stale "planned" cells), which I fixed in a new commit |
| 16 Nov | Claude Code | Review of the release PR #59 (`staging` to `main`) | Claude Code ran the client suite (44 passed), the type-check, the build, and the deploy script tests (11 OK) at `8a49f43`, showed the old workflow fail the new tests (#47) and the footer tests fail before the code (#56), and read all 16 changed files. It did not run the end-to-end tests or the image, because Docker was not running. I posted the review and merged the release PR myself |
| 18 Nov | Claude Code | Review of PR #60 (the record of the second deployment and of C-04 to C-06) | Claude Code checked the run, the digest, the revision, the tag, and the served script against GitHub and the live service, read-only. I did not sign in on the live service and did not run the Cloud Shell commands in #60, and the review says so |
| 22 Nov | Claude Code | The Lab 5 report (my part, a check of everything it cites, the PDF) and the updates of this file, of `traceability.md` (version 0.5), and of the private evidence log (part of #35) | All 41 links of the PDF were opened (all answer 200). The run, commit, PR, and Issue data and the CI counts (131, 44, and 11 tests) were compared with GitHub and the run log. Each of the 22 screenshots was looked at against its caption. The PDF text was searched for secrets, local paths, and personal data. I did not check the Secret Manager and Workload Identity names in the Console |
| 23 to 29 Nov | Claude Code | Lab 6: our UAT cases (#63, PR #92), the acceptance testing of the other team's product, and the report | In many cases the agent operated the browser and ran page scripts; I typed every password. The report records who tested what, and says where a result is only as reported |
| 25 to 26 Nov | Claude Code | Lab 6 defect exercise and the correction of #64 (PR #67), with its release (PRs #68, #69) | A failing test before the fix (130 of 132 passed, then 132 of 132); review by WirachatTH; the cloud commands were run by a team member in Cloud Shell, not by the agent; the other team re-tested the corrected build |
| 26 to 28 Nov | Claude Code | Lab 7 change request #65: a rejection needs a category and 10 characters (PRs #66, #70, #72) | The contract was reviewed before any code; failing tests, then the code; review by WirachatTH; checks on the deployed service, where I signed in and the agent operated the browser |
| 27 to 28 Nov | Claude Code | Sprint 2: return and resubmission (#71, PR #73), second approval (#76, PR #77), and the end-to-end job in CI (#75, PR #78) | Contracts reviewed and revised before the tests; failing tests, then the code; the new CI job was shown to fail on a temporary commit before we relied on it; reviews by WirachatTH |
| 28 to 29 Nov | Claude Code | F-08 filtering and search (PR #80), the F-09 and F-10 contracts (PR #85), two releases (PRs #82, #83, #87, #90), status documents (PRs #89, #91, #92), and the Lab 6, Lab 7, and Deliverable 2 reports | Failing tests, then the code, for F-08; CI on every PR; sign-in checks on the deployed service after the releases; the reviews and confirmations of WirachatTH |
| 10 Dec | Claude Code | Final Delivery: the decided requests (PR #94), paging (PR #96), the summary (PR #101), the accessibility scan and layout fixes (PR #102), the keyboard journey and the timing script (PR #105), the shared sign-in count (PR #106), and Issues #98 to #100, #103, and #104 | Contract, failing test, and code as separate commits; the server, client, and end-to-end suites run locally with the counts written in each PR; CI; reviews by WirachatTH |
| 10 Dec | Claude Code | Review of WirachatTH's pull request #97 (the error page and the sign-out across tabs) | Claude Code ran the type check, the client suite, the end-to-end tests, and the red commits, and showed with a throwaway test that a late answer could undo Log out; WirachatTH fixed it test first. I posted the review myself |
| 11 Dec | Claude Code | Review of WirachatTH's pull request #108 (the final UAT cases for the other team) | Claude Code compared the quoted screen texts with the source and found a wrong requirement reference. I posted the approval myself, and it says that the cases were not run in a browser |
| 11 Dec | Claude Code | The release candidate run, the merge of `main` back into `staging` (PR #109), the release PR (#110), the final requirement matrix and completion records, and the PDF appendices (#100) | The server, client, end-to-end, and deploy-script suites run at `93e3f29`, with the counts in #110; the matrix is generated from the contracts and the test reports; reviews of #109 and #110 by WirachatTH |
| 11 Dec | Claude Code | Review of WirachatTH's pull request #112 (the final UAT cases v0.3, with the release and their dry run) | Claude Code compared the release data with the tag and the deploy log, one known limitation with my comment on #106, and another with the style sheet; it found a wrong time in a heading and a wrong sentence. I posted the approval myself; the cases were not run for this review |
| 11 Dec | Claude Code | The acceptance testing of the other team's Sprint 3 product, which they asked us to do | The agent ran their test cases in a browser with Playwright scripts, using the shared test password that I put in a local file. The report to them says that an AI agent ran the steps, and leaves the acceptance decision to me |
| 11 Dec | Claude Code | Checking the other team's acceptance test results for our product, and recording them (#100) | Claude Code read their record, looked through their 30 screenshots, and compared them with the record; the cases were not run again |

### AI mistakes caught, and how

| Mistake | How it was caught | Result |
|---|---|---|
| A PR note said `decided_at` and the history entry's time were "the same value" (they were not: 7 of 7 decided rows differed, up to 0.85 s, from two different clocks) | review of PR #30 by WirachatTH (AI-assisted, see their section); I then read the database | Contract v0.7, a failing test, and a fix: both use one timestamp (PR #36) |
| A PR said an environment variable (`CI`) was missing from `.env.example`; it was documented as a commented line, which my search had skipped | review of PR #31 by WirachatTH (AI-assisted, see their section) | The wrong gap was removed (`2ed615f`) |
| A reviewer id above 2,147,483,647 reached the database lookup and gave a `500` | review of PR #29 by WirachatTH (AI-assisted, see their section) | Test first, then `400 "Choose a reviewer."` (PR #36) |
| Two assertions of TEST-F04-18 could not pass with the existing screen | Writing the implementation | Fixed in a separate `test` commit before the code (`587d3e4`), stated in the PR |
| An early test (TEST-F03-09) used a raw Prisma error that hides the constraint name, so it could not check what AC-F03-09 asks | Running it | Rewritten with the `pg` driver, which returns the constraint name |
| Weak tests that passed before any code existed (a `404` from a missing route looked like a success) | Reading the red run | Each such test now has a positive control, or is listed as "passes when first written" |
| `docker build` failed at `npm ci`: the schema was copied too late for the `postinstall` step | The build itself | Schema copied before `npm ci` |
| Python bytecode (`.pyc`) was committed by mistake | I noticed it in `git status` right after the commit | Removed and ignored (`e4281f5`); it stays in the history of one commit, because rewriting pushed commits is not allowed |
| Two made-up commit hashes were typed into PR drafts | Checking every hash with `git rev-parse` before posting | Replaced with the real ones before the PRs were opened |
| An earlier cleanup stopped a process found by port number, which turned out to belong to another project's container | Reading the process list afterwards | Nothing was harmed. New rule: stop only processes I started, verified by their command line |
| A draft of `traceability.md` section 5 said the footer "is checked on the deployed page", when the live page had no footer yet | Comparing each sentence of the draft with what I had read from the live service | Reworded before the commit (PR #58); the sentence was added back only after the release, in #60 |
| After the first deployment, `deployment.md` section 1 still said "planned" and "once it exists", and section 6.1 said its commands were "checked against the first real deployment" | Review of PR #58 by WirachatTH (AI-assisted, see their section) | I changed only what I could confirm, corrected 6.1, and pushed a new commit (`765d8ba`) |
| The description of PR #58 said the search of the diff found only the `SMOKE_*` names, but "Secret Manager" matched too | Re-reading the output of the search | The description was corrected to name both |
| A stray file (`o3.txt`, the output of a `curl` call) was written to the repository root | `git status` before the commit | Removed before committing |
| The Lab 7 contract described two screen behaviours that no acceptance criterion tested, and missed ten links in the traceability table | Review of PR #66 by WirachatTH | Added before the first test |
| The return contract gave no message for the loser of two simultaneous actions, and a screen that forgot the revision on Reject or Return would have passed every acceptance criterion | Review of PR #73 by WirachatTH | Revised before the tests |
| The second-approval contract left two database rules open (a first approval on a submitted request, or by the requester), and the seed contract still said four accounts | Review of PR #77 by WirachatTH | A further constraint and the cases added before the tests |
| The planned shared sign-in count would have dropped attempts still in progress after a successful sign-in, and the summary contract said every number is zero in an empty period although decisions are counted by their own day | Review of PR #85 by WirachatTH | Both contracts revised |
| Our UAT plan told the tester to expect "15 minutes" in the lock message, which holds only if the five attempts are made within about a minute | The other team's run showed "14 minutes" | Wording corrected (PR #92) |
| A new test approved a resubmitted request without naming its revision, so it could never pass | Running it | Fixed in its own `test` commit (`311fd16`) |
| A new end-to-end test failed with a `TypeError` instead of an assertion, which does not show that it fails for the intended reason | Reading the red run | It checks the status of the answer first |
| A local end-to-end run reached another project's container, which was using port 3000 | The error message was not one this application writes | The API of this project was run on another port |

## WirachatTH (Member A)

- **Tool:** Claude Code, run by WirachatTH on their own computer, in this repository and in the folder that holds the course
  handouts. It was used for planning, for the GitHub commands I asked for, for reviewing the teammate's pull requests, and for
  drafting documents. I did not use an AI tool to write the application code; that was written in the teammate's Claude Code
  session (see their section).
- **My reviews were AI-assisted.** For each pull request, Claude Code read the diff, ran checks, and produced findings and a
  suggested review comment. I read the result again, decided what to post, and posted the comments and merged the pull requests
  myself. The AI did not approve or merge anything.
- **Secrets:** I did not give a password, token, key, or connection string to the AI tool.

| Period | Tool | Task (Issue / PR) | How I verified the result |
|---|---|---|---|
| 12 Nov | Claude Code | Converted the course PDFs to Markdown, explained the deliverables and how Lab 5 relates to Deliverable 1, checked the theme choice, compressed the schedule, and advised reusing the TokTickIT scaffold | Compared the Markdown with the PDFs and the schedule with the handout dates; the theme and stack decisions were mine |
| 14 Nov | Claude Code | Created the public repository, wrote the git-ignored `private/plan.md` that the teammate's agent used as its plan, and closed Issue #2, using `gh` commands I asked for (#2) | Checked the repository, its settings, and the Issue on GitHub; `private/` is not tracked |
| 14 to 15 Nov | Claude Code | A shell script that watches GitHub for new pull requests (`private/watch-prs.sh`, git-ignored, read-only) | Ran it and read its output against the pull request list on GitHub |
| 14 to 15 Nov | Claude Code | Reviews of the teammate's pull requests (#13, #14, #17 to #32, and #36 to #47): findings and suggested comments, with checks run in scratch folders (clean installs, type-checks, the tests that need no database, mutation checks, `npm audit`, the offline deploy-script tests, and `gh api` checks) | I read each finding and the evidence, posted the comments, and decided each merge. Results that needed the database or Google Cloud were not rechecked by me |
| 15 Nov | Claude Code | Google Cloud help for Issue #1: a step list and a checklist to find out whether a Gmail can get the Free Trial (kept outside the repository) | Followed the Student Guide, Episode 1, and checked each step against it |
| 15 Nov | Claude Code | The three-sprint plan, `docs/sprints/plan.md` (Issue #6, PR #48) | The allocation was checked with a script against `srs.md` and `features.md` (10 of 10 features agree on sprint and dependencies); reviewed by Menelaus122 in PR #48 |

### AI mistakes caught, and how

| Mistake | How it was caught | Result |
|---|---|---|
| A check on PR #37 that swaps in a deliberately unsafe file handler to see whether the path-traversal test fails did not change the file, so it proved nothing | The output still showed the original line, so I did not accept the "pass" | The check was redone and the test failed as it should |
| A script that cross-checked the result table of PR #44 against the contracts matched 0 rows, because it split the table columns wrongly | The output said 0 rows for 108 acceptance criteria | The script was fixed, and it then matched 108 of 108 |
| The AI told me not to enable "delete branch on merge" for the stacked pull requests, because it said deleting a base branch could close the dependent pull requests. It had not checked this: GitHub retargets them to the merged pull request's base branch | The teammate's review of PR #49, and then GitHub's documentation | The AI's original advice was fine and its retraction was wrong. The real problem in the stack was different: two pull requests were merged into an old branch after their base had already merged, and reached `staging` through PR #36 |
