-- Progress in the self-paced lessons (/learn), for people with an account: one row per account,
-- gone with the account. Without an account, progress stays in the browser and nothing is here.
--
-- data is the progress as JSON (shared/progress.ts): per lesson, which steps are done and the
-- code typed for each step. updated_at is the time of the last save and also the row's version:
-- a save only replaces the row it read, so that two devices cannot overwrite each other.
--
-- Comments in this file contain no semicolons, so that any tool can split it into statements.

CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  updated_at INTEGER NOT NULL,
  data TEXT NOT NULL
);
