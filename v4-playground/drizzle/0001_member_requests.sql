CREATE TABLE member_requests (id TEXT PRIMARY KEY NOT NULL, room TEXT NOT NULL, requester TEXT NOT NULL, target TEXT NOT NULL, expires INTEGER NOT NULL, UNIQUE(room,target));
