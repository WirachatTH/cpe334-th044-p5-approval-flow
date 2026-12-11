import { expect, test, type Page } from "@playwright/test";
import { SCREENS, makeData, openScreen, signIn, type Data, type Who } from "./screens.js";

// F-10 part B: the main screens at a phone, a tablet, and a desktop size (AC-F10-03), also with long texts that have no
// space to break at (AC-F10-04).

const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
];

// What is wrong with the layout, in words: a page that scrolls sideways, or a control that is not wholly inside the
// width of the page or cuts off its own text.
async function problems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const found: string[] = [];
    const scroll = document.documentElement.scrollWidth;
    if (scroll > width) found.push(`the page is ${scroll}px wide in a ${width}px window`);
    for (const element of document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea")) {
      const box = element.getBoundingClientRect();
      if (box.width === 0 && box.height === 0) continue;
      const text = (element.innerText || element.id || element.getAttribute("href") || "").trim().slice(0, 30);
      const name = `${element.tagName.toLowerCase()} "${text}"`;
      if (box.left < -0.5 || box.right > width + 0.5) {
        found.push(`${name} reaches outside the page, from ${Math.round(box.left)} to ${Math.round(box.right)}`);
      } else if (element.tagName === "BUTTON" && element.scrollWidth > element.clientWidth + 1) {
        found.push(`${name} cuts off its text`);
      }
    }
    return found;
  });
}

async function checkAllSizes(page: Page, name: string) {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    expect.soft(await problems(page), `${name} at ${size.width} × ${size.height}`).toEqual([]);
  }
}

let data: Data;
test.beforeAll(async ({ playwright }, testInfo) => {
  data = await makeData(playwright, testInfo.project.use.baseURL!);
});

for (const screen of SCREENS) {
  test(`TEST-F10-03 / AC-F10-03: ${screen.name} fits a phone, a tablet, and a desktop`, async ({ page }) => {
    await openScreen(page, screen, data);
    await checkAllSizes(page, screen.name);
  });
}

test("TEST-F10-04 / AC-F10-04: long texts without spaces wrap in the lists and in Request Detail", async ({ page }) => {
  const q = encodeURIComponent(data.long.title);
  const shown: [string, Who, string][] = [
    ["My Requests", "ploy", `/requests?q=${q}`],
    ["Request Detail of the requester", "ploy", `/requests/${data.long.id}`],
    ["Decided", "mint", `/reviews/decided?q=${q}`],
    ["Request Detail of the reviewer", "mint", `/requests/${data.long.id}`],
  ];
  for (const [name, who, path] of shown) {
    await signIn(page.request, who);
    await page.goto(path);
    await expect(page.getByText(data.long.title).first(), `${name} shows the long title`).toBeVisible();
    await checkAllSizes(page, name);
  }
});
