# Hyper Notepad (self-hosted)

A lightweight, self-hosted rich-text notepad that looks and feels like
[hypernotepad.com](https://hypernotepad.com) — but every note stays on **your**
server. One Next.js process, one SQLite file, no accounts, no cloud, no tracking.

![Hyper Notepad screenshot](docs/screenshot.png)

## Why this exists

Hyper Notepad is a hosted product: your notes live on someone else's servers and
the free tier is funded by a premium plan. This project keeps the parts that make
it pleasant — the dark, distraction-free UI, the formatting toolbar, instant
sharing — and makes it run on a $0/month Oracle Cloud instance you already own.

It is designed for **one person**. There are no multi-user accounts, no Google
sign-in and no sync service: the server *is* the sync service.

## Features

**Editing**

- Rich text with Tiptap/ProseMirror: headings 1–4, bold, italic, underline,
  strikethrough, inline code, links, text colour, highlight colour
- Bullet lists, numbered lists, task lists with checkboxes
- Blockquotes, horizontal rules, code blocks with syntax highlighting and a
  language selector, tables (add/remove rows and columns, header row)
- Image upload (drag & drop, paste, or the toolbar) — files are stored on the VPS
- Floating selection menu (bold, italic, strike, code, highlight, link)
- Inline calculations: type `12*4=` and the answer appears
- Undo/redo, keyboard shortcuts, auto-linked URLs

**Notes**

- Sidebar with search, sorting (last edited / created / A–Z), pinning and delete
- Autosave 700 ms after you stop typing, plus a manual **Save**
- Note details (words, characters, created/edited) in the info popover
- Download as `.txt` or a standalone `.html`, or print

**Sharing**

- Read-only share link per note
- Optional password protection (scrypt-hashed)
- Optional expiry (1 hour / 1 day / 7 days / 30 days / never)
- Revoke sharing at any time

**App**

- Light, dark and system themes
- Editor width (narrow/medium/wide), text size and spellcheck settings
- Optional single-password login for the whole instance
- Fully responsive — the sidebar becomes a drawer on phones
- No external services, no CDN, fonts are self-hosted

## Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16 (App Router) | one process for UI + API, standalone output for cheap deploys |
| UI | React 19 + Tailwind CSS 4 | fast to iterate, small CSS output |
| Editor | Tiptap 3 + ProseMirror | the same editor family Hyper Notepad uses |
| Database | SQLite via Prisma | one file to back up, zero daemons |
| Auth | HMAC-signed cookie | no session store, no external IdP |
| Fonts | DM Sans (self-hosted, OFL) | matches the reference UI without a CDN |

Memory at idle in production is roughly **90–150 MB RSS**, which leaves plenty of
headroom on a 1 GB VM. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the exact
numbers and tuning.

## Quick start (local)

```bash
git clone <your-repo-url> hyper-notepad
cd hyper-notepad
npm install
cp .env.example .env
npx prisma db push
npm run dev
```

Open <http://localhost:3000>. On first launch the app seeds eleven sample notes so
the interface is not empty; set `SEED_DEMO=false` to start with a blank notepad.

To use a password, add `APP_PASSWORD=...` to `.env` and restart.

## Deploying to Netlify

1. Provision a PostgreSQL database (for example [Netlify DB](https://docs.netlify.com/build/data-and-storage/netlify-db/), [Neon](https://neon.tech), or [Supabase](https://supabase.com)).
2. Push the Prisma schema to your database:
   ```bash
   DATABASE_URL="postgresql://..." npx prisma db push
   ```
3. Connect the `netlify` branch in Netlify. `netlify.toml` configures `@netlify/plugin-nextjs` and `npm run build` (`prisma generate && next build`).
4. Set environment variables in Netlify Site Configuration:
   - `DATABASE_URL` — your PostgreSQL connection string (required)
   - `APP_PASSWORD` — password to protect the app (recommended)
   - `SESSION_SECRET` — long random string (>= 16 chars) for signing session cookies (required when `APP_PASSWORD` is set)
   - `SEED_DEMO` — `"true"` or `"false"` (optional)
   - `APP_INITIALS` — avatar letter in the sidebar footer (optional, defaults to `"P"`)

Uploaded images are stored in **Netlify Blobs** (store name `uploads`), which works automatically on Netlify without extra configuration.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_PASSWORD` | *(unset)* | If set, the whole app requires this password. Leave unset behind your own auth. |
| `SESSION_SECRET` | auto-generated | Secret used to sign the session cookie. Set it to a long random string in production so sessions survive redeploys. |
| `NOTES_DB_PATH` | `./data/notes.db` | Absolute path to the SQLite file. |
| `DATA_DIR` | `./data` | Where uploads and the fallback session secret live. |
| `SEED_DEMO` | `true` | Set to `false` to skip the sample notes on first launch. |
| `APP_INITIALS` | `P` | Letter shown in the avatar in the sidebar footer. |
| `NODE_ENV` | — | Set to `production` when running the built app. |

`DATABASE_URL` is only used by the Prisma CLI (`prisma db push`). The running app
reads `NOTES_DB_PATH`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server on port 3000 |
| `npm run build` | Production build (standalone output) |
| `npm start` | Run the production server from `.next/standalone` |
| `npm run lint` | ESLint |
| `npm run db:push` | Create/update the SQLite schema |
| `npm run db:generate` | Regenerate the Prisma client |

## Project structure

```
prisma/schema.prisma        Note model (SQLite)
src/app/page.tsx            Server component: auth gate + note list
src/app/api/                Notes, sharing, uploads, exports, auth
src/components/hyper/       App shell, sidebar, modals, login, public share view
src/components/editor/      Tiptap editor, toolbar, code block view, extensions
src/lib/                    Prisma client, auth, note helpers, paths
data/                       SQLite DB + uploaded images (git-ignored)
docs/                       Deployment and architecture documentation
```

## Data & backups

Everything lives in `data/`:

```
data/
├── notes.db        all notes, sharing tokens, password hashes
├── .session-secret fallback cookie-signing secret
└── uploads/        inserted images
```

Back up that folder and you have backed up the whole app. `scripts/backup.sh`
creates a timestamped `.tar.gz` and prunes old copies; point it at a cron job.

## Security notes

- Set `APP_PASSWORD` whenever the instance is reachable from the internet. The
  password is compared in constant time and never stored.
- Session cookies are `HttpOnly`, `SameSite=Lax` and `Secure` in production.
- Uploaded files are restricted to PNG/JPEG/GIF/WebP/AVIF and 6 MB.
- Share tokens use 96 bits of randomness. Share passwords are hashed with scrypt.
- The app is single-user by design. Do not expose it as a multi-user service.

## Documentation

- [Deployment & hosting on Oracle Cloud (1 GB)](docs/DEPLOYMENT.md)
- [How it is made](docs/ARCHITECTURE.md)

## License

MIT for the application code. DM Sans is licensed under the SIL Open Font License.
Hyper Notepad is a product of its own author; this is an independent,
self-hosted alternative and is not affiliated with it.
