-- The sign-in attempts, shared by all instances (F-10 part D). Additive: the previous release does not use the table
-- and keeps counting in its own memory.
CREATE TABLE "login_attempt" (
    "id" SERIAL NOT NULL,
    "email_key" TEXT NOT NULL,
    "failed" BOOLEAN NOT NULL DEFAULT false,
    "attempted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_attempt_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "login_attempt_email_key_attempted_at_idx" ON "login_attempt"("email_key", "attempted_at");

CREATE INDEX "login_attempt_attempted_at_idx" ON "login_attempt"("attempted_at");
