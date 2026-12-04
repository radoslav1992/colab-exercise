-- The paid plan and the AI drafts of assignment notebooks.
--
-- subscriptions: one row per account that has bought the plan, kept up to date from the payment
-- service's notices (server/billing.ts). status is the service's own word (active, trialing,
-- past_due, paused, canceled). period_start and period_end are the current billing period and
-- ends_at is when access ends once the plan is cancelled (all in UTC milliseconds). event_at is
-- the time of the newest notice that was applied, so that a late notice cannot undo a newer one.
-- Card details are never here: they stay with the payment service.
--
-- ai_drafts: one row for each AI draft that was asked for, to count against the allowance. It
-- holds no text: neither what the teacher asked for nor what came back is stored. A draft is
-- pending while the AI is working and done when it has answered. A draft that fails is removed,
-- so it does not use up the allowance.
--
-- Comments in this file contain no semicolons, so that any tool can split it into statements.

CREATE TABLE IF NOT EXISTS subscriptions (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL,
  subscription_id TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  period_start INTEGER,
  period_end INTEGER,
  ends_at INTEGER,
  event_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_drafts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL CHECK (plan IN ('free', 'paid')),
  state TEXT NOT NULL CHECK (state IN ('pending', 'done')),
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS ai_drafts_by_user ON ai_drafts (user_id, plan, created_at);
