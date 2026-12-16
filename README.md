# Bhram Gaming

A mini-games starter built with the PERN stack: PostgreSQL, Express, React, and Node.js. In development, Vite serves the frontend and proxies `/api` requests to Express. In production, Express serves both the built frontend and the API from one server and port.

## Requirements

- Node.js 20 or newer
- PostgreSQL 14 or newer (pgAdmin can be used to create/manage the database)

## Setup

1. Install packages: `npm install`
2. Create a PostgreSQL database named `minigames_db` in pgAdmin (you have already done this).
3. Copy `.env.example` to `.env` and set `DATABASE_URL` to your PostgreSQL username, password, host and port, plus a long random `JWT_SECRET`. Example: `postgresql://postgres:YOUR_PASSWORD@localhost:5432/minigames_db`.
4. Create the tables: `npm run db:init`. Or, in pgAdmin, select `minigames_db`, open **Tools → Query Tool**, open `server/db/schema.sql`, and run it.
5. Start the app: `npm run dev`
6. Open the Vite URL shown in the terminal, usually `http://localhost:5173`.

The API health endpoint is `http://localhost:5000/api/health`. Registration and login use `/api/auth/register` and `/api/auth/login`; the current-user endpoint is `/api/auth/me` and requires a bearer token.

## Database tables

The idempotent schema creates these tables in the `public` schema and seeds the game catalog and starter achievements:

| Table | Purpose |
| --- | --- |
| `users` | Login identity, email, password hash and account status. |
| `player_profiles` | Display name, avatar, bio and profile visibility. |
| `user_settings` | Notification preferences, visibility and theme. |
| `word_library` | Valid Word Duel guesses, unique per account. |
| `word_targets` | Secret Word Duel answers already presented to each account. |
| `game_challenges` | Friend game invitations and accepted room sessions. |
| `chat_messages` | Direct friend messages, public game chat, and challenge room chat. |
| `app_migrations` | Idempotent schema migration markers. |
| `game_categories` | Game groupings such as Quick play and Brain break. |
| `games` | Game catalog, player limits, publishing status and display order. |
| `game_sessions` | Individual game attempts and session state. |
| `session_players` | Players participating in multiplayer sessions. |
| `scores` | Results, linked to players and optionally to games/sessions. |
| `friendships` | Friend requests and accepted/blocked relationships. |
| `achievements` | Achievement definitions and unlock criteria. |
| `user_achievements` | Achievements earned and progress per player. |
| `notifications` | In-app alerts with read status and flexible payloads. |
| `feedback` | Game ideas, bug reports, ratings and general feedback. |

Running `npm run db:init` again is safe: existing users and scores are preserved, and catalog seed rows are inserted only if missing. Back up important data before applying schema changes to a database that already contains other application data.

## Production

Set `NODE_ENV=production`, configure the same environment variables, build the frontend with `npm run build`, and run `npm start`. Express serves the frontend and API on the configured `PORT` (5000 by default).

### Deploy on Render with Neon

1. Create a Neon project and copy its pooled PostgreSQL connection string. Keep the password private. Set `DATABASE_URL` to that value and `JWT_SECRET` to a long, random secret in Render's environment settings. Set `NODE_ENV=production`.
2. In Render, create a **Web Service** connected to this GitHub repository. Use **Node** as the runtime, `npm install` as the build command, and `npm start` as the start command. Render provides `PORT` automatically.
3. Set `CLIENT_ORIGIN` to the public Render URL only if the frontend and API are hosted on different origins. For this single-service setup, leave it unset; same-origin API requests do not need a cross-origin allowlist.
4. Run the schema once against Neon before the first launch, using a trusted local environment with `DATABASE_URL` set to the Neon URL: `npm run db:init`. The command is safe to rerun and seeds/updates the game catalog. Do not put database credentials in the repository. Neon may require `?sslmode=require` in its connection string; use the URL Neon provides.
5. After deployment, open `/api/health` on the Render URL and confirm it reports `{"status":"ok","database":"connected"}`. Then register two accounts, accept a friend request, and challenge each other in any of the 12 games to join a shared online room.

The deployed service must have network access to Neon. Keep `DATABASE_URL` and `JWT_SECRET` in Render's environment settings, never in GitHub. `.env.example` contains placeholders only; `.env*` files are ignored except that template.

### Admin and feedback

After the schema is initialized, provision an administrator with `ADMIN_EMAIL`, `ADMIN_PASSWORD` (8–128 characters), and optionally `ADMIN_FULL_NAME` set in the environment, then run `npm run admin:provision`. The script only stores a bcrypt password hash and enables the admin role for that email. Remove the temporary password environment variable afterward. The Admin tab separates pending ideas, approved ideas, converted ideas, and player reviews. Game suggestions and game ratings are stored separately. Admins can approve/reject ideas or mark them as converted; each status change notifies the author. New ideas generate an admin notification with the submitter's name/contact and full description.

## Structure

```text
src/                  React app, pages, and styles
server/               Express API
  db/                 PostgreSQL pool and schema
  middleware/         Authentication middleware
  routes/              API routes
```

The site is branded Bhram Gaming and includes account registration/login, games, profile, friends, notifications, reviews, about, and 404 pages. All pages require an account except registration/login. Registration supports a full name, optional username/email/mobile identifiers (one is required), optional picture, date of birth, and password confirmation. The Me page shows account details, allows username/avatar edits, password changes, and confirmed sign-out. Friend challenges create shared database-backed rooms for all 12 games. The room server checks turns and legal moves; private information such as Word Duel answers, hidden Memory Match cards, Sea Battle fleets, and unrevealed penalty shots stays hidden from the opposing player. Friends can search public profiles, send and accept requests, and use direct or game-room chat. Profile discovery is off for new and existing accounts until enabled. Active status uses a 90-second heartbeat window. Word Duel guesses are accepted from the shared word list and recorded in each account's word library. Guesses may be reused, while secret answers are tracked separately so they are not presented to that account again. The included word list is distributed under the MIT license in `public/WORD-LIST-LICENSE.txt`.

## Themes and installable app

The interface follows the device color preference on first visit. The header has a Theme section for choosing a primary accent color, plus a light/dark switch; both choices are saved on the device. The production build includes a web app manifest, app icons, an install prompt where supported, and a service worker that caches the app shell and game artwork for offline visits. API requests are not cached. Service worker installation is disabled in Vite development mode and enabled in the production build.


