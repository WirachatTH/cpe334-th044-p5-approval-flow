import type { PrismaClient } from "@prisma/client";

// Login attempt throttle (F-01 contract §1.2 step 3, §1.5; F-10 contract §1.2; SRS NFR-05, D-17), first adapted from
// the team's Labs 1-4 scaffold (Lab 3 code).
//
// Failures are counted per normalised email, never per IP: every browser reaches the API through the same proxy, so
// an IP cannot tell users apart. Unknown emails are counted exactly like real ones; otherwise a 429 for one and a 401
// for the other would reveal which emails exist.
//
// The limit is a sliding window: once an email has MAX_FAILURES attempts inside the last WINDOW_MS, it is refused
// until the oldest failure leaves the window (at exactly WINDOW_MS it has left).
//
// The attempts are rows of the table login_attempt, so every instance sees the same count and a restart keeps it.
// Each attempt is RESERVED before its password is checked, and counts like a failure until its outcome is recorded;
// otherwise a burst of guesses would pass the check before any of them was counted. The check and the reservation run
// in one transaction that holds a lock for the email, so two requests, also on two instances, cannot both take the
// last place.

export const MAX_FAILURES = 5;
export const WINDOW_MS = 15 * 60 * 1000;
// A burst of sign-ins for one email waits its turn at the lock.
const PATIENCE = { maxWait: 10_000, timeout: 10_000 };

export type AttemptOutcome = "failure" | "success" | "neutral";
export interface Attempt {
  id: number;
  key: string;
}
export type AttemptStart = { allowed: true; attempt: Attempt } | { allowed: false; retryAfterSeconds: number };

export function throttleKey(email: string): string {
  return email.trim().toLowerCase();
}

export class LoginThrottle {
  constructor(private readonly prisma: PrismaClient) {}

  // Reserves one attempt, or refuses it.
  beginAttempt(email: string, now: number): Promise<AttemptStart> {
    const key = throttleKey(email);
    return this.prisma.$transaction(async (tx): Promise<AttemptStart> => {
      // Held until the transaction ends; the next one for this email then counts what this one wrote.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
      // The expired rows of every email are removed: sign-in is public, so rows of emails that never come back must
      // not stay.
      await tx.loginAttempt.deleteMany({ where: { attemptedAt: { lte: new Date(now - WINDOW_MS) } } });

      const counted = await tx.loginAttempt.findMany({ where: { emailKey: key }, orderBy: { attemptedAt: "asc" } });
      if (counted.length >= MAX_FAILURES) {
        // The earliest the email can be allowed again is when its oldest failure leaves the window. With attempts
        // still being checked there may be no failure yet; if they all fail, the window starts now.
        const oldest = counted.find((row) => row.failed)?.attemptedAt.getTime() ?? now;
        return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000)) };
      }

      const { id } = await tx.loginAttempt.create({ data: { emailKey: key, attemptedAt: new Date(now) } });
      return { allowed: true, attempt: { id, key } };
    }, PATIENCE);
  }

  // Records the outcome of a reserved attempt. Every allowed attempt ends here.
  async endAttempt({ id, key }: Attempt, outcome: AttemptOutcome, now: number): Promise<void> {
    if (outcome === "failure") {
      // The window runs from the failure.
      await this.prisma.loginAttempt.updateMany({ where: { id }, data: { failed: true, attemptedAt: new Date(now) } });
    } else if (outcome === "success") {
      // A success clears the failures. Attempts still being checked keep their reservations and record their own
      // outcomes.
      await this.prisma.loginAttempt.deleteMany({ where: { OR: [{ id }, { emailKey: key, failed: true }] } });
    } else {
      await this.prisma.loginAttempt.deleteMany({ where: { id } });
    }
  }

  // Forgets every attempt; used by the tests.
  async clear(): Promise<void> {
    await this.prisma.loginAttempt.deleteMany();
  }
}
