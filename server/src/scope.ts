import type { Prisma, Role } from "@prisma/client";

// Who may see a request (BR-08): its requester, its assigned reviewer, the reviewer who recorded its latest decision,
// and every reviewer while it waits for the second approval. Request Detail and the summary use this one rule, so a
// number never counts a request that the caller could not open (BR-18).
export function visibleTo(user: { id: number; role: Role }): Prisma.ApprovalRequestWhereInput {
  return {
    OR: [
      { requesterId: user.id },
      { assignedReviewerId: user.id },
      { decidedById: user.id },
      ...(user.role === "REVIEWER" ? [{ status: "AWAITING_SECOND_APPROVAL" as const }] : []),
    ],
  };
}
