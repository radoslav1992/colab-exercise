-- Invitations: the email addresses a teacher invited to a course and that have not joined yet.
--
-- An invitation admits the account with that email address: the person sees the course on
-- "My courses" and joins with one click, also while joining by code is switched off. The row is
-- deleted when the person joins or declines, when the teacher withdraws it, and with the course.
-- email is stored in lower case, as users.email is.
--
-- sent_at is when the last invitation email was handed to the mail service, and null when the
-- site sends no email or the sending failed. The teacher then writes to the person.
--
-- This is migration 0004 although the folder has no 0003: the live database already records a
-- 0003_plans.sql, from work that is not merged yet (the branch claude/ai-assignments), and two
-- files with one number would be told apart by their names only.
--
-- Comments in this file contain no semicolons, so that any tool can split it into statements.

CREATE TABLE IF NOT EXISTS invitations (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  invited_at INTEGER NOT NULL,
  sent_at INTEGER,
  sent_count INTEGER NOT NULL DEFAULT 0,
  UNIQUE (course_id, email)
);

CREATE INDEX IF NOT EXISTS invitations_by_email ON invitations(email);
