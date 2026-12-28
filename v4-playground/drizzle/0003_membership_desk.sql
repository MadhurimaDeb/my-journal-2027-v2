CREATE TABLE membership_requests (id TEXT PRIMARY KEY NOT NULL,email TEXT NOT NULL,plan TEXT NOT NULL,reference TEXT NOT NULL,created INTEGER NOT NULL,status TEXT NOT NULL,reviewed INTEGER);
--> statement-breakpoint
CREATE UNIQUE INDEX pending_membership ON membership_requests(email) WHERE status='Pending';
--> statement-breakpoint
CREATE UNIQUE INDEX used_reference ON membership_requests(reference) WHERE status!='Declined';
--> statement-breakpoint
CREATE TABLE membership_log (id TEXT PRIMARY KEY NOT NULL,email TEXT NOT NULL,action TEXT NOT NULL,created INTEGER NOT NULL,until_ms INTEGER NOT NULL,request_id TEXT UNIQUE);
--> statement-breakpoint
CREATE TABLE messages (id TEXT PRIMARY KEY NOT NULL,email TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL,reply TEXT,answered INTEGER);
--> statement-breakpoint
CREATE INDEX member_messages ON messages(email,created);
