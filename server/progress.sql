CREATE SCHEMA pf_progress;
CREATE TABLE pf_progress.completions (
  learner uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  lesson smallint NOT NULL CHECK (lesson BETWEEN 0 AND 7),
  PRIMARY KEY (learner, lesson)
);
REVOKE ALL ON SCHEMA pf_progress FROM PUBLIC;
REVOKE ALL ON pf_progress.completions FROM PUBLIC;
