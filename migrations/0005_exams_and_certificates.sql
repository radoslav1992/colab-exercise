-- The exams (/exam) and the certificates (/certificate), for people with an account. Both are
-- gone with the account.
--
-- exam_attempts: questions is the JSON list of the task ids the server drew. outcomes has one
-- letter per answer, in order (c correct, w wrong, s left empty), and is written by the server,
-- which compares what the browser sent with the right results.
--
-- certificates: one per account and subject. subject is a track of the course, "course" for all
-- of it, or "exam-" and the exam's name. The id is public, it is the address people share. name
-- is the one the learner chose for the certificate. score is the best pass of an exam, and null
-- for a track, where total is the number of lessons.
--
-- Comments in this file contain no semicolons, so that any tool can split it into statements.

CREATE TABLE IF NOT EXISTS exam_attempts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  questions TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  finished_at INTEGER,
  outcomes TEXT NOT NULL DEFAULT '',
  score INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS exam_attempts_by_user ON exam_attempts(user_id, started_at);

CREATE TABLE IF NOT EXISTS certificates (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  name TEXT NOT NULL,
  issued_at INTEGER NOT NULL,
  score INTEGER,
  total INTEGER NOT NULL,
  UNIQUE (user_id, subject)
);
