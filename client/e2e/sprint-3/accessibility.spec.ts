import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { SCREENS, makeData, openScreen, type Data } from "./screens.js";

// F-10 part A (AC-F10-01): no serious or critical WCAG 2.1 AA violation on any main screen.

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

let data: Data;
test.beforeAll(async ({ playwright }, testInfo) => {
  data = await makeData(playwright, testInfo.project.use.baseURL!);
});

for (const screen of SCREENS) {
  test(`TEST-F10-01 / AC-F10-01: ${screen.name} has no serious accessibility violation`, async ({ page }) => {
    await openScreen(page, screen, data);
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    const serious = violations
      .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
      .map((violation) => {
        const where = violation.nodes.map((node) => node.target.join(" ")).join(", ");
        return `${violation.id} (${violation.impact}): ${violation.help}, at ${where}`;
      });
    expect(serious).toEqual([]);
  });
}
