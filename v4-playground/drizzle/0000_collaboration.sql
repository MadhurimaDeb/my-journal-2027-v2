CREATE TABLE plans (email TEXT PRIMARY KEY NOT NULL, plan TEXT NOT NULL, until_ms INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE rooms (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL, owner TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE seats (room TEXT NOT NULL, email TEXT NOT NULL, uid TEXT, role TEXT NOT NULL, token TEXT UNIQUE, expires INTEGER NOT NULL, PRIMARY KEY(room,email));
--> statement-breakpoint
CREATE TABLE posts (id TEXT PRIMARY KEY NOT NULL, room TEXT NOT NULL, author TEXT NOT NULL, label TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, due TEXT NOT NULL, amount INTEGER NOT NULL, assigned TEXT NOT NULL, done INTEGER NOT NULL, created INTEGER NOT NULL, filetype TEXT NOT NULL, filename TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX posts_by_room ON posts(room,created);
--> statement-breakpoint
CREATE INDEX seats_by_user ON seats(uid);
