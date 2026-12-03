-- Skyrise online rankings (Cloudflare D1). Create the tables once with:
--   npx wrangler d1 execute skyrise --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  level INTEGER NOT NULL DEFAULT 1,
  created INTEGER NOT NULL,
  last_run INTEGER NOT NULL DEFAULT 0
);

-- One best score per player per board and period:
--   daily: period = Daily tower number    week: period = week number    all: period = 0
CREATE TABLE IF NOT EXISTS scores (
  board TEXT NOT NULL,
  period INTEGER NOT NULL,
  player TEXT NOT NULL,
  score INTEGER NOT NULL,
  meters INTEGER NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (board, period, player)
);

CREATE INDEX IF NOT EXISTS scores_rank ON scores (board, period, score DESC);

-- Cloud backup of each player's save, so a new phone or a reinstall gets it back.
CREATE TABLE IF NOT EXISTS saves (
  player TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated INTEGER NOT NULL
);

-- Recovery codes (stored hashed): typing one on another device restores that player.
CREATE TABLE IF NOT EXISTS recovery (
  code_hash TEXT PRIMARY KEY,
  player TEXT NOT NULL UNIQUE
);

-- Leaderboard names reported by other players. Three reports hide a name.
CREATE TABLE IF NOT EXISTS reports (
  reporter TEXT NOT NULL,
  target TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (reporter, target)
);

-- Anonymous crash and frame-rate reports from players' phones (no player id or name),
-- so problems on real devices can be found and fixed. Kept to the newest 20,000.
CREATE TABLE IF NOT EXISTS diag (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  v TEXT NOT NULL DEFAULT '',
  dev TEXT NOT NULL DEFAULT '',
  msg TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL DEFAULT '{}'
);
-- Kind "progress" rows are anonymous milestones (src/funnel.ts): a random install id, the
-- City Hall level reached or the day returned. They have their own cap of 200,000 rows.
-- (An index only, so running this file again on an existing database is safe.)
CREATE INDEX IF NOT EXISTS diag_kind ON diag (kind, at);

-- Ghosts to race: when a player's best on a board improves, how fast that tower grew
-- (the game tick at which it reached each floor), worked out by the server's replay.
CREATE TABLE IF NOT EXISTS ghosts (
  board TEXT NOT NULL,
  period INTEGER NOT NULL,
  player TEXT NOT NULL,
  pace TEXT NOT NULL,
  PRIMARY KEY (board, period, player)
);

-- Anonymous play statistics (see src/stats.ts): a random id per install that is never
-- linked to a player, and for each item the day since that install first played, how
-- many towers it had built, and the tower's numbers. Kept to the newest 300,000.
CREATE TABLE IF NOT EXISTS stats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  install TEXT NOT NULL,
  kind TEXT NOT NULL,
  day INTEGER NOT NULL DEFAULT 0,
  towers INTEGER NOT NULL DEFAULT 0,
  v TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS stats_kind ON stats (kind, at);

-- "Beat my tower" challenges: a shared tower's numbers and pace (for the ghost), and who
-- has tried it. Names are the leaderboard nicknames players chose; nothing else.
CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  score INTEGER NOT NULL,
  meters INTEGER NOT NULL,
  floors INTEGER NOT NULL,
  pace TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS challenge_tries (
  challenge TEXT NOT NULL,
  at INTEGER NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  score INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS challenge_tries_by ON challenge_tries (challenge, at);

-- Boosts on ranked towers (see "Boosts" in worker.js). boost_bank: per player and boost,
-- the most their cloud saves show they bought. boost_uses: each ranked tower that used one.
CREATE TABLE IF NOT EXISTS boost_bank (
  player TEXT NOT NULL,
  boost TEXT NOT NULL,
  credit INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (player, boost)
);
CREATE TABLE IF NOT EXISTS boost_uses (
  player TEXT NOT NULL,
  boost TEXT NOT NULL,
  run TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (player, boost, run)
);

-- Friends: each player's city snapshot under a short friend code anyone can look up.
CREATE TABLE IF NOT EXISTS cities (
  code TEXT PRIMARY KEY,
  player TEXT NOT NULL UNIQUE,
  at INTEGER NOT NULL,
  data TEXT NOT NULL
);

-- Buildaroo gifts: a player visiting a friend's city leaves a small gift (one per friend a
-- day); it waits here until the friend opens the game and collects it.
CREATE TABLE IF NOT EXISTS gifts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  to_code TEXT NOT NULL,
  from_code TEXT NOT NULL,
  from_name TEXT NOT NULL,
  day INTEGER NOT NULL,
  at INTEGER NOT NULL,
  UNIQUE (from_code, to_code, day)
);
CREATE INDEX IF NOT EXISTS gifts_to ON gifts (to_code);

-- The Community Spire: each player's perfect floors (from checked ranked towers) per week;
-- the week's shared tower is their sum.
CREATE TABLE IF NOT EXISTS spire (
  week INTEGER NOT NULL,
  player TEXT NOT NULL,
  floors INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (week, player)
);

-- Buildaroo's weekly contest ("Most grown this week", weeks start Monday 00:00 UTC): per
-- week and player, the people gained this week (score), the people the town had at its last
-- share (last) and when (at), and whether the week's prize was collected. New table only, so
-- running this file again on an existing database is safe.
CREATE TABLE IF NOT EXISTS city_weeks (
  week INTEGER NOT NULL,
  player TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  last INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL,
  claimed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (week, player)
);
CREATE INDEX IF NOT EXISTS city_weeks_by_score ON city_weeks (week, score);
CREATE INDEX IF NOT EXISTS city_weeks_by_player ON city_weeks (player, week);
