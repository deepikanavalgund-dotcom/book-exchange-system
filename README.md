# OpenShelf – Digital Public Library & Book Exchange

Full-stack platform for borrowing, donating and exchanging books, reading e-books in the browser,
and building study habits (Focus Room + Study Tracker).

| Layer | Tech |
|---|---|
| Frontend | React 18 + Vite + TypeScript, Tailwind CSS, Framer Motion, Lucide, Recharts, React Router, React Hot Toast, pdf.js |
| Backend | Node.js + Express (REST), Socket.IO, zod validation, JWT in httpOnly cookie |
| Database | PostgreSQL + Prisma ORM |
| Auth | Email/password (bcrypt) + Google OAuth 2.0 (ID token verified server-side), separate admin portal |
| Files | Cloudinary (covers) with local-disk fallback for development |

```
client/   React app (pages/, components/, context/, lib/)           -> deploy to Vercel
server/   Express API (routes/, middleware/, utils/, prisma/)       -> deploy to Render / Railway
```

## 1. Run locally

Requirements: Node 18.18+, PostgreSQL 14+ (or `docker compose up -d` for the bundled one).

```bash
# --- API ---
cd server
cp .env.example .env          # then edit: JWT_SECRET, DATABASE_URL, (optional) Google/SMTP/Cloudinary
npm install
npx prisma migrate dev --name init   # creates tables AND the server/prisma/migrations folder (commit it)
npm run seed                  # demo catalogue, users, loans, study history, 4 sample e-books
npm run dev                   # http://localhost:4000

# --- Web app ---
cd ../client
cp .env.example .env
npm install
npm run dev                   # http://localhost:5173  (Vite proxies /api, /uploads, /socket.io to :4000)
```

Generate a JWT secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

**Demo accounts (after seeding)**

| Role | Email | Password |
|---|---|---|
| Student | `demo@library.local` | `Demo@12345` |
| Admin | `SEED_ADMIN_EMAIL` (default `admin@library.local`) | `SEED_ADMIN_PASSWORD` (default `ChangeMe!12345`) – change it |

Admin portal: `/admin/login`. Member login: `/login`.

Local development tip: set `REQUIRE_EMAIL_VERIFICATION=false` if you have no SMTP. If SMTP is empty, verification and
password-reset links are printed to the API console instead of being emailed.

## 2. What is implemented

All 18 pages: Landing, Register, Login, Admin Login, User Dashboard, Admin Dashboard, Digital Library, Book Details,
Donate, Borrowed Books, Book Exchange, E-book Reader, Focus Room, Study Tracker, Profile, Notifications, About, Contact.

* **Borrowing**: request -> admin approves/rejects -> loan with due date -> member requests return -> admin confirms. Copy-level
  inventory (`BookCopy`) with an atomic claim on approval, so a copy can never be lent twice. Hourly job sends due-soon and overdue notices.
* **Donations**: Pending -> Approved (book record created) -> Received (copy added to inventory) / Rejected, with notifications at each step.
* **Exchange**: peer-to-peer (owner accepts/rejects, both sides notified) and library-managed (admin decides). Admin can monitor all.
* **E-books**: in-browser PDF reader (pages, zoom, search, bookmarks, saved progress, history). Files are served only through an
  authenticated endpoint and **only when the admin confirmed distribution rights** at upload time.
* **Focus Room**: Pomodoro (25/5/15, customisable), pause/reset, daily goal, history, ambient sounds (generated with Web Audio, no files),
  full-screen mode, completion message, shared room with live status over Socket.IO.
* **Study Tracker**: goals, subjects, tasks, pages, hours, streak, weekly chart, month calendar, GitHub-style heatmap. Stored in the DB.
* **Admin**: stats, users (search / activate / promote), books + inventory + categories + e-book upload, all request queues,
  analytics charts, notification centre + contact messages, audit log.
* **Notifications**: persisted in the DB, pushed live with Socket.IO, with 60 s polling as a fallback.

## 3. Security model

* Passwords hashed with bcrypt (cost 12); constant-time-ish login to limit account enumeration.
* Session = JWT in an `httpOnly`, `Secure` (in production) cookie. **The role is never stored in the token**; it is re-read from
  the database on every request, so deactivating or demoting a user takes effect immediately.
* Admin routes are protected by `requireAdmin` on the server (the React guard is only UX). Users cannot self-assign roles:
  request schemas have no `role` field and zod strips unknown keys. Admin Google sign-in only works for accounts that are already admins
  or whose email is listed in `ADMIN_EMAILS`.
* CSRF: per-session token (returned by `/auth/me` and login) must be echoed in the `X-CSRF-Token` header on every unsafe request, plus a strict CORS allow-list.
* Helmet headers, rate limiting (global + strict on auth endpoints), zod validation on every body, Prisma parameterised queries
  (the few raw queries use tagged templates), upload validation by magic bytes + size limits, audit log for admin actions.
* Secrets live only in server environment variables. The Google client ID in the frontend is public by design.

## 4. Deployment

### Database (Neon, Supabase, Railway, Render Postgres …)
Create a PostgreSQL database and copy its connection string (`?sslmode=require` if the provider needs it).

### API -> Render (or Railway)
Use `render.yaml` (Blueprint) or create a Web Service manually:

* Root directory `server`, build `npm ci && npx prisma generate`, start `npx prisma migrate deploy && node src/index.js`
* Environment variables:

| Variable | Notes |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | managed Postgres URL |
| `JWT_SECRET` | 32+ random chars (server refuses to start otherwise) |
| `CLIENT_URL` | exact Vercel origin, e.g. `https://openshelf.vercel.app` (comma-separate to allow several) |
| `COOKIE_SAMESITE` | `none` when the web app and API are on different domains (HTTPS required) |
| `GOOGLE_CLIENT_ID` | OAuth Web client ID |
| `ADMIN_EMAILS` | comma-separated emails pre-approved as administrators |
| `SMTP_*`, `MAIL_FROM` | for verification / reset emails |
| `CLOUDINARY_*` | book cover storage. **Required on Render/Railway**: local disk is wiped on every deploy |
| `REQUIRE_EMAIL_VERIFICATION` | `true` in production |

* Run the seed **once** if you want demo data: `npm run seed` in the service shell (set `SEED_ADMIN_PASSWORD` first). Skip it for a real launch and
  create your admin by putting your email in `ADMIN_EMAILS` and signing in via Google at `/admin/login`.
* E-book PDFs are stored on local disk (`server/uploads/ebooks`). On Render attach a persistent disk mounted at `/opt/render/project/src/server/uploads`
  (or extend `utils/upload.js` to use object storage) – otherwise uploaded e-books disappear on redeploy.
* Socket.IO presence for the shared study room is in memory: run a single instance (or add the Socket.IO Redis adapter to scale out).

### Web app -> Vercel
* Root directory `client`, framework Vite, build `npm run build`, output `dist` (`vercel.json` already adds the SPA rewrite and security headers).
* Environment variables: `VITE_API_URL=https://<your-api-host>` and `VITE_GOOGLE_CLIENT_ID=<same client id>`.

### Google OAuth 2.0 setup
1. Google Cloud Console -> APIs & Services -> Credentials -> *Create OAuth client ID* -> **Web application**.
2. Authorised JavaScript origins: `http://localhost:5173` and your production Vercel URL (no redirect URI is needed for the ID-token flow used here).
3. Put the client ID in `GOOGLE_CLIENT_ID` (server) and `VITE_GOOGLE_CLIENT_ID` (client). Without it the Google buttons show as disabled.

### Migrations
Development: `npx prisma migrate dev --name <change>`. Production: `npx prisma migrate deploy` (runs in the start command above).
`npm run db:push` is available for quick prototypes without migration files.

## 5. Project layout
```
server/prisma/schema.prisma     22 models: User, Category, Book, BookCopy, Donation, BorrowRequest, BorrowTransaction, ReturnRecord,
                                ExchangeListing, ExchangeRequest, Ebook, ReadingProgress, Bookmark, StudySession, DailyStudyGoal,
                                StudyTask, StudySubject, Notification, Wishlist, RecentView, AuditLog, ContactMessage
server/src/routes/*             one router per module (auth, books, borrow, donations, exchange, ebooks, study, admin …)
server/src/middleware/*         auth (session + CSRF + roles), validate (zod), error handling
server/src/utils/*              upload/storage, notify (DB + socket), inventory sync, mail, audit
client/src/pages/*              user + public pages;  pages/admin/*  admin pages
client/src/components/*         layouts, UI kit (modals, confirm dialogs, skeletons, empty states), heatmap, book cards
```

## 6. Notes
* The seeded books use real titles and authors for realism, but the ISBNs and descriptions are demo placeholders. The four sample
  e-books are original texts generated by the seed script, so the library genuinely holds the rights to them.
* The Role is a Prisma enum (`USER` / `ADMIN`) rather than a separate table.

## Quick start on Windows
1. Install Node.js 18+ and PostgreSQL (set the `postgres` user's password to `postgres`).
2. Double-click `setup.bat` (installs packages, creates the database, loads demo data).
3. Double-click `start.bat` (starts API + website and opens http://localhost:5173).
`server/.env` is pre-filled for local use (random JWT secret, email verification off).
