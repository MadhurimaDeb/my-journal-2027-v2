CREATE TABLE journal_checkpoints (uid TEXT NOT NULL,day_number INTEGER NOT NULL,rev INTEGER NOT NULL,PRIMARY KEY(uid,day_number));
--> statement-breakpoint
CREATE TABLE room_rights (room TEXT NOT NULL,email TEXT NOT NULL,PRIMARY KEY(room,email));
--> statement-breakpoint
CREATE TABLE discussions (id TEXT PRIMARY KEY NOT NULL,room TEXT NOT NULL,post TEXT NOT NULL,actor TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX discussion_posts ON discussions(room,post,created);
--> statement-breakpoint
CREATE TABLE reactions (room TEXT NOT NULL,post TEXT NOT NULL,actor TEXT NOT NULL,emoji TEXT NOT NULL,PRIMARY KEY(room,post,actor));
--> statement-breakpoint
CREATE TABLE shares (room TEXT NOT NULL,post TEXT NOT NULL,email TEXT NOT NULL,cents INTEGER NOT NULL,PRIMARY KEY(room,post,email));
--> statement-breakpoint
CREATE TABLE room_reads (room TEXT NOT NULL,uid TEXT NOT NULL,seen INTEGER NOT NULL,PRIMARY KEY(room,uid));
--> statement-breakpoint
CREATE TABLE closed_pairs (room TEXT PRIMARY KEY NOT NULL);
