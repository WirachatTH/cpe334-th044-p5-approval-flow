import { Prisma, RequestStatus } from "@prisma/client";

// The filters and the page of a list, read from its query string (F-08 contract §1.4). Every problem is reported at
// once. The filters are a list of conditions that the caller combines with its own record scope with AND, so that a
// filter can only make a list smaller (BR-18). A parameter that is not named here is ignored.

const NAMES = ["q", "status", "from", "to", "minAmount", "maxAmount", "page", "pageSize"] as const;
type Name = (typeof NAMES)[number];

const PAGE_SIZE = 20;
const PAGE_SIZE_MAX = 100;
// The largest offset worth asking the database for: a page beyond it is empty.
const MAX_OFFSET = 2_147_483_647;
const BAD_PAGE = "Page must be 1 or more.";
const BAD_PAGE_SIZE = "Page size must be between 1 and 100.";
const TEXT_MAX = 120;
const TEXT_TOO_LONG = "Search text must be 120 characters or fewer.";
const CHOOSE_STATUS = "Choose a status from the list.";
const DATE_FORMAT = "Enter a date as YYYY-MM-DD.";
const DATE_ORDER = "The end date is before the start date.";
const AMOUNT_FORMAT = "Enter the amount as a number, for example 1250.50.";
const AMOUNT_ORDER = "The maximum is below the minimum.";
const ONCE = "Give this filter once.";

const STATUSES: readonly string[] = Object.values(RequestStatus);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export type Filters =
  | {
      ok: true;
      where: Prisma.ApprovalRequestWhereInput[];
      // What the answer says about its page, and the part of the list the database is asked for.
      paging: { page: number; pageSize: number };
      window: { skip: number; take: number };
    }
  | { ok: false; fields: Record<string, string> };

// A whole number written in digits only; anything else counts as 0, which no parameter accepts.
const wholeNumber = (text: string) => (/^\d+$/.test(text) ? Number(text) : 0);

// The first instant of a calendar day in Asia/Bangkok (UTC+7, without daylight saving), or null when the text is not a
// real date written as YYYY-MM-DD.
function startOfDay(text: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || text.startsWith("0000")) return null;
  const midnight = new Date(`${text}T00:00:00.000Z`);
  if (Number.isNaN(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== text) return null;
  return midnight.getTime() - 7 * HOUR;
}

const amountOf = (text: string) => (/^\d{1,7}(\.\d{1,2})?$/.test(text) ? new Prisma.Decimal(text) : null);

// The number or the title holds the text, ignoring case. The wildcards of LIKE are escaped, so they match themselves.
function textCondition(text: string): Prisma.ApprovalRequestWhereInput {
  // No stored text can hold NUL, and the database refuses it in a query: it matches nothing.
  if (text.includes("\u0000")) return { id: { in: [] } };
  const contains = text.replace(/[\\%_]/g, "\\$&");
  return {
    OR: [
      { requestNumber: { contains, mode: "insensitive" } },
      { title: { contains, mode: "insensitive" } },
    ],
  };
}

// The parameters that are given with a value. A blank one counts as not given; one that is given twice, or written as
// a list or an object, is a problem of its field.
function givenValues<K extends string>(
  query: Record<string, unknown>,
  names: readonly K[],
  fields: Record<string, string>,
): Partial<Record<K, string>> {
  const given: Partial<Record<K, string>> = {};
  for (const name of names) {
    const value = query[name];
    if (value === undefined) continue;
    if (typeof value !== "string") fields[name] = ONCE;
    else if (value.trim() !== "") given[name] = value;
  }
  return given;
}

// Two optional days in Asia/Bangkok, both included: from the start of the first one to before the start of the day
// after the last one.
function periodOf(given: { from?: string; to?: string }, fields: Record<string, string>) {
  const from = given.from === undefined ? undefined : startOfDay(given.from);
  const to = given.to === undefined ? undefined : startOfDay(given.to);
  if (from === null) fields.from = DATE_FORMAT;
  if (to === null) fields.to = DATE_FORMAT;
  else if (typeof from === "number" && typeof to === "number" && to < from) fields.to = DATE_ORDER;
  return {
    ...(typeof from === "number" ? { gte: new Date(from) } : {}),
    ...(typeof to === "number" ? { lt: new Date(to + DAY) } : {}),
  };
}

export type Period =
  | { ok: true; from: string | null; to: string | null; range: { gte?: Date; lt?: Date } }
  | { ok: false; fields: Record<string, string> };

// The period of the summary (F-09 contract §1.4): the date rules of a list, and nothing else.
export function readPeriod(query: Record<string, unknown>): Period {
  const fields: Record<string, string> = {};
  const given = givenValues(query, ["from", "to"], fields);
  const range = periodOf(given, fields);
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, from: given.from ?? null, to: given.to ?? null, range };
}

export function readFilters(query: Record<string, unknown>): Filters {
  const fields: Record<string, string> = {};
  const given: Partial<Record<Name, string>> = givenValues(query, NAMES, fields);

  const where: Prisma.ApprovalRequestWhereInput[] = [];

  if (given.q !== undefined) {
    const text = given.q.trim();
    if ([...text].length > TEXT_MAX) fields.q = TEXT_TOO_LONG;
    else where.push(textCondition(text));
  }

  if (given.status !== undefined) {
    if (!STATUSES.includes(given.status)) fields.status = CHOOSE_STATUS;
    else where.push({ status: given.status as RequestStatus });
  }

  const createdAt = periodOf(given, fields);
  if (Object.keys(createdAt).length > 0) where.push({ createdAt });

  const min = given.minAmount === undefined ? undefined : amountOf(given.minAmount);
  const max = given.maxAmount === undefined ? undefined : amountOf(given.maxAmount);
  if (min === null) fields.minAmount = AMOUNT_FORMAT;
  if (max === null) fields.maxAmount = AMOUNT_FORMAT;
  else if (min && max && max.lt(min)) fields.maxAmount = AMOUNT_ORDER;
  if (min) where.push({ amount: { gte: min } });
  if (max) where.push({ amount: { lte: max } });

  const page = given.page === undefined ? 1 : wholeNumber(given.page);
  if (page < 1) fields.page = BAD_PAGE;
  const pageSize = given.pageSize === undefined ? PAGE_SIZE : wholeNumber(given.pageSize);
  if (pageSize < 1 || pageSize > PAGE_SIZE_MAX) fields.pageSize = BAD_PAGE_SIZE;

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  const window = { skip: Math.min((page - 1) * pageSize, MAX_OFFSET), take: pageSize };
  return { ok: true, where, paging: { page, pageSize }, window };
}
