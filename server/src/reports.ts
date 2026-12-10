import type { Express } from "express";
import { Prisma, type PrismaClient, type RequestStatus } from "@prisma/client";
import type { AuthLocals } from "./authorization.js";
import { sendError } from "./errors.js";
import { readPeriod } from "./filters.js";
import { DECISIONS } from "./reviews.js";
import { visibleTo } from "./scope.js";

// The summary (F-09 contract): the requests the caller may see, counted and added by status for a period, and for a
// reviewer what they decided in it. It only reads.

// The statuses in the order the summary gives them.
const ORDER: RequestStatus[] = ["SUBMITTED", "AWAITING_SECOND_APPROVAL", "RETURNED", "APPROVED", "REJECTED"];

export function registerReportRoutes(app: Express, { prisma }: { prisma: PrismaClient }): void {
  app.get("/api/reports/summary", async (req, res, next) => {
    try {
      const period = readPeriod(req.query);
      if (!period.ok) return sendError(res, 400, "VALIDATION_ERROR", "Some fields need attention.", period.fields);
      const { user } = (res.locals as AuthLocals).auth!;

      // Both counts are read from one state of the database (contract §1.5).
      const { groups, decisions } = await prisma.$transaction(
        async (tx) => ({
          // A request belongs to the period by the day it was first submitted.
          groups: await tx.approvalRequest.groupBy({
            by: ["status"],
            where: { AND: [visibleTo(user), { createdAt: period.range }] },
            _count: { _all: true },
            _sum: { amount: true },
          }),
          // A decision belongs to it by the day it was made, whenever the request was submitted.
          decisions:
            user.role === "REVIEWER"
              ? await tx.requestEvent.groupBy({
                  by: ["type"],
                  where: { actorId: user.id, type: { in: DECISIONS }, createdAt: period.range },
                  _count: { _all: true },
                })
              : null,
        }),
        { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
      );

      const zero = new Prisma.Decimal(0);
      const byStatus = ORDER.map((status) => {
        const group = groups.find((candidate) => candidate.status === status);
        return { status, count: group?._count._all ?? 0, sum: group?._sum.amount ?? zero };
      });
      const decided = (types: string[]) =>
        decisions!.filter((group) => types.includes(group.type)).reduce((count, group) => count + group._count._all, 0);

      res.json({
        period: { from: period.from, to: period.to },
        byStatus: byStatus.map(({ status, count, sum }) => ({ status, count, totalAmount: sum.toFixed(2) })),
        total: {
          count: byStatus.reduce((count, row) => count + row.count, 0),
          totalAmount: byStatus.reduce((total, row) => total.plus(row.sum), zero).toFixed(2),
        },
        // A first of two approvals is an approval.
        myDecisions: decisions && {
          approved: decided(["APPROVED", "FIRST_APPROVED"]),
          rejected: decided(["REJECTED"]),
        },
      });
    } catch (error) {
      next(error);
    }
  });
}
