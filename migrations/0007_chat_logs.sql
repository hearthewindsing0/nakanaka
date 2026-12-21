-- Every conversation a player has, kept to judge how the talk goes and to
-- make the characters better (Henry, 2026-12-19). One row per chat, sent by
-- the browser when the chat ends (src/analytics/chatlog.ts, POST
-- /api/chat/log in worker/chat-log.ts). Players can switch it off in
-- Settings. Rows older than 90 days are deleted as new ones come in.
-- `data` is the whole chat as JSON: who, where, every turn with its timing
-- and help taps. The columns beside it are copies for quick counting.
CREATE TABLE IF NOT EXISTS chat_logs (
  id TEXT PRIMARY KEY,
  player_id TEXT,
  user_id TEXT,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  started TEXT NOT NULL,
  area TEXT,
  person TEXT NOT NULL,
  via TEXT,
  turns INTEGER NOT NULL,
  player_turns INTEGER NOT NULL,
  seconds INTEGER,
  ended TEXT,
  country TEXT,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS chat_logs_at ON chat_logs (at);
CREATE INDEX IF NOT EXISTS chat_logs_person ON chat_logs (person);
