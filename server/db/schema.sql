-- Bhram Gaming schema. Safe to run repeatedly; existing users and scores are kept.

CREATE TABLE IF NOT EXISTS app_migrations (
  version VARCHAR(80) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  username VARCHAR(24),
  email VARCHAR(255) UNIQUE,
  mobile VARCHAR(20),
  password_hash TEXT NOT NULL,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT users_contact_identifier_check CHECK (username IS NOT NULL OR email IS NOT NULL OR mobile IS NOT NULL)
);
ALTER TABLE users ALTER COLUMN username DROP NOT NULL;
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mobile VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;
DO $user_identifier_constraint$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_contact_identifier_check') THEN
    ALTER TABLE users ADD CONSTRAINT users_contact_identifier_check CHECK (username IS NOT NULL OR email IS NOT NULL OR mobile IS NOT NULL);
  END IF;
END
$user_identifier_constraint$;
CREATE UNIQUE INDEX IF NOT EXISTS users_mobile_unique_idx ON users (mobile) WHERE mobile IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_idx ON users (LOWER(username));
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (LOWER(email)) WHERE email IS NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;

-- Optional public profile data is kept separate from login credentials.
CREATE TABLE IF NOT EXISTS player_profiles (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name VARCHAR(80),
  display_name VARCHAR(40),
  avatar_url TEXT,
  bio VARCHAR(240),
  country_code CHAR(2),
  date_of_birth DATE,
  profile_visibility VARCHAR(12) NOT NULL DEFAULT 'private' CHECK (profile_visibility IN ('public', 'friends', 'private')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE player_profiles ADD COLUMN IF NOT EXISTS full_name VARCHAR(80);
UPDATE player_profiles SET full_name = display_name WHERE full_name IS NULL AND display_name IS NOT NULL;

CREATE TABLE IF NOT EXISTS game_categories (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(40) NOT NULL UNIQUE,
  slug VARCHAR(50) NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS games (
  id BIGSERIAL PRIMARY KEY,
  category_id BIGINT REFERENCES game_categories(id) ON DELETE SET NULL,
  slug VARCHAR(50) NOT NULL UNIQUE,
  title VARCHAR(100) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT,
  min_players SMALLINT NOT NULL DEFAULT 1 CHECK (min_players > 0),
  max_players SMALLINT NOT NULL DEFAULT 1 CHECK (max_players >= min_players),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS games_published_order_idx ON games (is_published, sort_order);

-- A session is one attempt at a game. Scores remain a separate table so a
-- multiplayer session can eventually have one result per participating player.
CREATE TABLE IF NOT EXISTS game_sessions (
  id BIGSERIAL PRIMARY KEY,
  game_id BIGINT NOT NULL REFERENCES games(id) ON DELETE RESTRICT,
  host_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'completed', 'abandoned')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  session_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ended_at IS NULL OR ended_at >= started_at)
);
CREATE INDEX IF NOT EXISTS game_sessions_game_started_idx ON game_sessions (game_id, started_at DESC);
CREATE INDEX IF NOT EXISTS game_sessions_host_started_idx ON game_sessions (host_user_id, started_at DESC);

CREATE TABLE IF NOT EXISTS scores (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_slug VARCHAR(50) NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE scores ADD COLUMN IF NOT EXISTS game_id BIGINT REFERENCES games(id) ON DELETE SET NULL;
ALTER TABLE scores ADD COLUMN IF NOT EXISTS session_id BIGINT REFERENCES game_sessions(id) ON DELETE SET NULL;
ALTER TABLE scores ADD COLUMN IF NOT EXISTS duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds >= 0);
ALTER TABLE scores ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;
CREATE INDEX IF NOT EXISTS scores_game_rank_idx ON scores (game_slug, score DESC, created_at ASC);
CREATE INDEX IF NOT EXISTS scores_user_recent_idx ON scores (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS scores_session_idx ON scores (session_id);

CREATE TABLE IF NOT EXISTS session_players (
  session_id BIGINT NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seat SMALLINT CHECK (seat IS NULL OR seat > 0),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at TIMESTAMPTZ,
  PRIMARY KEY (session_id, user_id)
);
CREATE INDEX IF NOT EXISTS session_players_user_idx ON session_players (user_id, joined_at DESC);

CREATE TABLE IF NOT EXISTS friendships (
  id BIGSERIAL PRIMARY KEY,
  requester_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  addressee_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(12) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (requester_id <> addressee_id),
  UNIQUE (requester_id, addressee_id)
);
CREATE INDEX IF NOT EXISTS friendships_addressee_status_idx ON friendships (addressee_id, status);

CREATE TABLE IF NOT EXISTS achievements (
  id BIGSERIAL PRIMARY KEY,
  slug VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL,
  description TEXT NOT NULL,
  icon VARCHAR(12) NOT NULL DEFAULT '✳',
  points INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0),
  criteria JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id BIGINT NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  progress JSONB NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (user_id, achievement_id)
);
CREATE INDEX IF NOT EXISTS user_achievements_recent_idx ON user_achievements (user_id, earned_at DESC);

CREATE TABLE IF NOT EXISTS notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind VARCHAR(30) NOT NULL,
  title VARCHAR(120) NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS notifications_user_unread_idx ON notifications (user_id, created_at DESC) WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS feedback (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  game_id BIGINT REFERENCES games(id) ON DELETE SET NULL,
  kind VARCHAR(20) NOT NULL CHECK (kind IN ('idea', 'bug', 'rating', 'general')),
  rating SMALLINT CHECK (rating IS NULL OR rating BETWEEN 1 AND 5),
  message TEXT NOT NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewing', 'resolved', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE feedback ADD COLUMN IF NOT EXISTS admin_read BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS feedback_status_created_idx ON feedback (status, created_at DESC);

CREATE TABLE IF NOT EXISTS game_suggestions (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','reviewing','approved','rejected','converted')),
  admin_notes TEXT NOT NULL DEFAULT '',
  created_game_slug VARCHAR(50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE game_suggestions ADD COLUMN IF NOT EXISTS admin_read BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS game_suggestions_admin_idx ON game_suggestions(status,created_at DESC);
CREATE INDEX IF NOT EXISTS game_suggestions_user_idx ON game_suggestions(user_id,created_at DESC);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
  friend_requests BOOLEAN NOT NULL DEFAULT TRUE,
  profile_visibility VARCHAR(12) NOT NULL DEFAULT 'private' CHECK (profile_visibility IN ('public', 'friends', 'private')),
  preferred_theme VARCHAR(12) NOT NULL DEFAULT 'system' CHECK (preferred_theme IN ('system', 'light', 'dark')),
  game_preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS game_preferences JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE player_profiles ALTER COLUMN profile_visibility SET DEFAULT 'private';
ALTER TABLE user_settings ALTER COLUMN profile_visibility SET DEFAULT 'private';
DO $profile_visibility_migration$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app_migrations WHERE version = 'profile-visibility-private-v1') THEN
    UPDATE player_profiles SET profile_visibility = 'private' WHERE profile_visibility = 'public';
    UPDATE user_settings SET profile_visibility = 'private' WHERE profile_visibility = 'public';
    INSERT INTO app_migrations (version) VALUES ('profile-visibility-private-v1');
  END IF;
END
$profile_visibility_migration$;

CREATE TABLE IF NOT EXISTS word_library (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  word VARCHAR(6) NOT NULL CHECK (word ~ '^[a-z]{5,6}$'),
  first_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, word)
);
CREATE INDEX IF NOT EXISTS word_library_recent_idx ON word_library (user_id, first_used_at DESC);

CREATE TABLE IF NOT EXISTS word_targets (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  word VARCHAR(6) NOT NULL CHECK (word ~ '^[a-z]{5,6}$'),
  first_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, word)
);
CREATE INDEX IF NOT EXISTS word_targets_recent_idx ON word_targets (user_id, first_used_at DESC);

CREATE TABLE IF NOT EXISTS game_challenges (
  id BIGSERIAL PRIMARY KEY,
  challenger_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenged_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_slug VARCHAR(50) NOT NULL,
  difficulty VARCHAR(12) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy','medium','hard','extreme')),
  status VARCHAR(12) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  session_id BIGINT REFERENCES game_sessions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (challenger_id <> challenged_id)
);
ALTER TABLE game_challenges ADD COLUMN IF NOT EXISTS difficulty VARCHAR(12) NOT NULL DEFAULT 'medium';
CREATE INDEX IF NOT EXISTS game_challenges_inbox_idx ON game_challenges (challenged_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS game_challenges_outbox_idx ON game_challenges (challenger_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
  id BIGSERIAL PRIMARY KEY,
  sender_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  room_slug VARCHAR(50),
  session_id BIGINT REFERENCES game_sessions(id) ON DELETE CASCADE,
  body VARCHAR(1000) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (recipient_id IS NOT NULL AND room_slug IS NULL AND session_id IS NULL) OR
    (recipient_id IS NULL AND room_slug IS NOT NULL AND session_id IS NULL) OR
    (recipient_id IS NULL AND room_slug IS NULL AND session_id IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS chat_room_recent_idx ON chat_messages (room_slug, id DESC);
CREATE INDEX IF NOT EXISTS chat_session_recent_idx ON chat_messages (session_id, id DESC);
CREATE INDEX IF NOT EXISTS chat_direct_recent_idx ON chat_messages (sender_id, recipient_id, id DESC);
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

-- Starter catalog.
UPDATE games SET is_published = FALSE WHERE slug = 'pixel-racer';
INSERT INTO game_categories (name, slug, description) VALUES
  ('Quick play', 'quick-play', 'Short arcade games for a quick break.'),
  ('Brain break', 'brain-break', 'Word and memory games for a little mental stretch.'),
  ('Arcade', 'arcade', 'Fast action and arcade races.')
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description;

INSERT INTO games (category_id, slug, title, description, min_players, max_players, is_published, sort_order)
SELECT c.id, g.slug, g.title, g.description, g.min_players, g.max_players, TRUE, g.sort_order
FROM (VALUES
  ('quick-play', 'neon-tic-tac-toe', 'Neon Tic-Tac-Toe', 'A familiar face-off, with a little more glow.', 2, 2, 1),
  ('quick-play', 'connect-four', 'Connect Four', 'Drop your counters. Connect four before your friend does.', 2, 2, 2),
  ('brain-break', 'word-sprint', 'Word Duel', 'Race a friend or the computer to solve your secret word.', 2, 2, 3),
  ('brain-break', 'memory-match', 'Memory Match', 'Flip, remember, and find your perfect pairs.', 1, 2, 4),
  ('quick-play', 'rock-paper-scissors', 'Rock Paper Scissors', 'A best-of-five showdown with a friend beside you.', 2, 2, 5),
  ('quick-play', 'dots-and-boxes', 'Dots & Boxes', 'Draw the lines, close a box, and claim the point.', 2, 2, 6)
  ,('arcade', 'racing-duel', 'Racing Duel', 'Two drivers race to the finish using keyboard or touch controls.', 2, 2, 7)
  ,('quick-play', 'sea-battle', 'Sea Battle', 'Hide your fleet, find your opponent, and claim the ocean.', 2, 2, 8)
  ,('quick-play', 'take-away', 'Take Away', 'Take one, two, or three tokens. Avoid taking the last one.', 2, 2, 9)
  ,('quick-play', 'five-lines', 'Five Lines', 'Build your own 5×5 board, then race to complete five lines.', 2, 2, 10)
  ,('brain-break', 'math-sprint', 'Math Sprint', 'Solve quick number puzzles and race to five points.', 2, 2, 11)
  ,('arcade', 'penalty-shootout', 'Penalty Shootout', 'Pick your corner, read the keeper, and score five goals.', 2, 2, 12)
) AS g(category_slug, slug, title, description, min_players, max_players, sort_order)
JOIN game_categories c ON c.slug = g.category_slug
ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  min_players = EXCLUDED.min_players,
  max_players = EXCLUDED.max_players,
  is_published = EXCLUDED.is_published,
  sort_order = EXCLUDED.sort_order,
  updated_at = NOW();

INSERT INTO achievements (slug, name, description, icon, points, criteria) VALUES
  ('first-game', 'First Quest', 'Play your first game.', '✳', 10, '{"games_played":1}'),
  ('five-games', 'On a Roll', 'Play five games.', '↗', 25, '{"games_played":5}'),
  ('friendly-face', 'Friendly Face', 'Play a multiplayer game.', '☺', 15, '{"multiplayer_games":1}')
ON CONFLICT (slug) DO NOTHING;

CREATE OR REPLACE FUNCTION notify_game_arrival() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_published AND (TG_OP = 'INSERT' OR OLD.is_published = FALSE) THEN
    INSERT INTO notifications (user_id, kind, title, body, payload)
    SELECT u.id, 'game_arrival', 'New game arrival', NEW.title || ' just joined the arcade.', jsonb_build_object('slug', NEW.slug)
    FROM users u;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS games_notify_arrival ON games;
CREATE TRIGGER games_notify_arrival AFTER INSERT OR UPDATE OF is_published ON games
  FOR EACH ROW EXECUTE FUNCTION notify_game_arrival();
