CREATE TABLE journal_versions (uid TEXT NOT NULL, rev INTEGER NOT NULL, object_key TEXT NOT NULL, saved INTEGER NOT NULL, digest TEXT NOT NULL, PRIMARY KEY(uid,rev));
--> statement-breakpoint
CREATE INDEX journal_backup_check ON journal_versions(uid,digest);
