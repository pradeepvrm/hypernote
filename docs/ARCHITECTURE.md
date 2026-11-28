# How Hyper Notepad is made

This document explains the architecture, the data flow and the decisions behind
the app. It is written for someone who wants to change it, not just run it.

```
┌────────────────────────────── Browser ──────────────────────────────┐
│  React shell (App.tsx)                                             │
│  ├── Sidebar (notes, search, sort, context menu)                   │
│  ├── TopBar (save status, Save, note info)                         │
│  ├── Toolbar (Tiptap commands, dropdowns)                          │
│  └── HyperEditor (Tiptap) ── autosave (700 ms) ──┐                 │
└──────────────────────────────────────────────────│─────────────────┘
                                                   │ JSON PATCH
                                                   ▼
┌────────────────────────────── Next.js 16 ─────────────────────────────────┐
│ page.tsx (RSC)      → auth check, seed, list notes, render shell          │
│ /api/notes         → CRUD + autosave patches                              │
│ /api/notes/:id/share → create/revoke share links, password, expiry        │
│ /api/share/:token  → public read-only note (no auth)                      │
│ /api/upload        → image upload to DATA_DIR/uploads                     │
│ /api/uploads/*     → static image serving                                 │
│ /api/export/:id    → .txt / .html download                                │
│ /api/auth/*        → password login/logout                                │
│                                                                          │
│ Prisma Client ──────────────► SQLite  data/notes.db                       │
└──────────────────────────────────────────────────────────────────────────┘
```

## 1. Why this stack

**Next.js App Router** gives one process for the UI and the API. The page is a
server component that checks the session, loads the note list and hands it to a
client shell. Share pages are server-rendered from the same route (`/?share=…`)
so a visitor never needs the editor bundle to read a note.

**Tiptap 3** is the editor Hyper Notepad itself uses (its CSS still contains
`.tiptap` selectors). Tiptap is a React wrapper around ProseMirror: the
document is a JSON tree, every formatting action is a transaction, and the
toolbar is just a set of buttons calling chainable commands. That model maps
perfectly onto "save the document as JSON and render it again later".

**SQLite + Prisma** because the requirement was "notes saved on the same VPS".
A single file is trivially backed up, has no daemon to babysit and is faster
than a network database for a single-user workload. Prisma provides typed
queries and migrations; the client is the only heavy dependency on the server.

**No external services**: fonts are self-hosted, images are local files, there
is no CDN, no analytics, no email. The app makes zero outbound requests at
runtime.

## 2. Data model

`prisma/schema.prisma` contains exactly one model:

| Column | Type | Notes |
| --- | --- | --- |
| `id` | cuid | primary key |
| `title` | string | derived from the first non-empty line on every save |
| `content` | string | Tiptap document JSON (source of truth) |
| `html` | string | sanitised HTML cache for read-only share pages |
| `text` | string | plain text for search, word counts and `.txt` export |
| `wordCount`, `charCount` | int | denormalised for the info popover |
| `pinned` | bool | sidebar ordering |
| `shareToken` | string? unique | 96-bit random token |
| `sharePasswordHash` | string? | `salt:scrypt(password)` |
| `shareExpiresAt` | datetime? | null = never |
| `createdAt`, `updatedAt` | datetime | `updatedAt` drives the default sort |

Indexes: `(updatedAt)` and `(pinned, updatedAt)`. For a personal notepad this is
all you need; at tens of thousands of notes the sidebar query is still a single
indexed scan.

### Title derivation

The sidebar title is not a separate field the user edits. On every save the
server flattens the Tiptap JSON to text (`docToText`) and takes the first
non-empty line, trimmed to 80 characters. Delete the first line and the note is
called "Untitled". This is exactly how the reference app behaves: the date notes
in the screenshot are notes whose first line is a date.

### HTML cache

The client sends `content` (JSON), `html` and `text` together. Storing the HTML
means a share page can be rendered with `dangerouslySetInnerHTML` without
loading Tiptap on the server or the visitor. The HTML is produced by the
authenticated owner's editor, so the trust boundary is the app password — a
single-user app does not need a full sanitiser, but if you ever make it
multi-user, sanitise `html` on the server before storing it.

## 3. The editing pipeline

`src/components/editor/extensions.ts` assembles the Tiptap extension list:

- `StarterKit` (paragraphs, headings 1–4, lists, blockquote, hard break,
  history, dropcursor, gapcursor), with `codeBlock`, `link` and `underline`
  disabled so the configured versions can be added once
- `Underline`, `Link` (autolink, `openOnClick: false`, `noopener`), `TaskList`
  and `TaskItem` (nested), `Table` + row/cell/header (resizable)
- `Image`, `TextStyle`, `Color`, `Highlight` (multicolor), `TextAlign`,
  `Typography`
- `Placeholder` — renders "Start typing to get started…" via a CSS `::before`
  on the first empty paragraph
- `CodeBlock` — `CodeBlockLowlight` extended with a React node view
- `Calculation` — a custom ProseMirror plugin (see below)

### Code blocks with a language picker

The stock lowlight extension renders `<pre><code>` and adds decorations from a
ProseMirror plugin. To get the language dropdown and the Copy button, the app
extends the extension with `ReactNodeViewRenderer`:

```tsx
export const CodeBlock = CodeBlockLowlight.extend({
  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockView);
  },
});
```

`CodeBlockView` renders a non-editable bar (`contentEditable={false}`) with a
`<select>` and a copy button, then `<pre><NodeViewContent as="div" /></pre>`.
The node view's content DOM stays editable, and the lowlight plugin's inline
decorations (`.hljs-keyword`, `.hljs-string`, …) are still applied inside it.
Only 20 common grammars are registered (JavaScript, TypeScript, Python, JSON,
CSS, HTML, Bash, SQL, Markdown, Rust, Go, Java, Kotlin, YAML, INI, PHP, Ruby,
C#, C++, C) so the client bundle stays small; unknown languages fall back to
plain, readable code.

### Inline calculations

A small `handleTextInput` plugin watches for `=`. It reads the text before the
cursor in the current textblock, matches `a op b` (with `+ - * / × ÷`), computes
the result and replaces the typed `=` with `=result`. Because the Typography
extension turns `*` into `×`, the regex accepts both.

### Floating menu and table menu

`BubbleMenu` (from `@tiptap/react/menus`) shows a small bar above a text
selection with bold, italic, strikethrough, inline code, highlight and link.
`shouldShow` hides it for empty selections, code blocks, links and images. Table
operations live in the toolbar's table dropdown, which appears only when the
cursor is inside a table.

### Images

The toolbar button opens a hidden file input; drag & drop and paste are handled
by `handleDrop`/`handlePaste` in `HyperEditor`. Both paths call `POST
/api/upload`, which validates the MIME type (PNG/JPEG/GIF/WebP/AVIF) and the 6 MB
limit, writes the file to `DATA_DIR/uploads/<timestamp>-<random>.<ext>` and
returns `/api/uploads/<name>`. The image is inserted as a Tiptap image node with
the returned URL, so the note JSON stays portable as long as the uploads folder
moves with the database.

## 4. Autosave

The client never saves on every keystroke. `App.tsx` keeps a `pendingRef` with
the last `{id, json, html, text}` and a 700 ms timer:

```
type → onUpdate → queueSave → debounce 700 ms → flush()
                                              ├── no id? POST /api/notes
                                              └── PATCH /api/notes/:id
```

`flush()` is also called when switching notes, creating a new note, pressing
`Ctrl/Cmd+S` and when the Save button is clicked, so no keystrokes are lost.
The response replaces the sidebar summary (title, word count, `updatedAt`) and
the note is re-sorted by the sidebar.

Two guards matter:

- `suppressRef` in `HyperEditor` blocks the `onUpdate` that Tiptap emits when
  `setContent` loads a note. Without it, simply opening a note would create an
  empty "Untitled" note.
- `openCounter` ignores stale `GET /api/notes/:id` responses when the user
  clicks through the sidebar quickly.

## 5. Sharing

`POST /api/notes/:id/share` creates a token (`randomBytes(12).toString("base64url")`),
optionally hashes a password with scrypt (`salt:hash`) and stores an expiry.
`GET /api/share/:token` is public and returns the HTML cache, the title and the
word count. If the note has a password, it returns `401 {hasPassword:true}` and
the client shows a password form; the password is posted to the same URL and
verified with a constant-time comparison of the scrypt output.

`GET /?share=<token>` is handled by the page server component, so a shared note
is fully server-rendered and does not require the editor JavaScript. The
`ShareView` component only adds the password form, the "Read-only" badge and the
footer.

Revoking sets `shareToken`, `sharePasswordHash` and `shareExpiresAt` to null;
the old link immediately 404s.

## 6. Auth

Auth is deliberately optional:

- `APP_PASSWORD` unset → open instance (fine behind Tailscale or an
  authenticating proxy).
- `APP_PASSWORD` set → every page and API route requires a session cookie.

`src/lib/auth.ts` issues `hn_session = base64url(json{exp}).hmac`. The HMAC key
comes from `SESSION_SECRET`, or a random secret persisted in
`DATA_DIR/.session-secret` so cookies survive restarts. Verification is
constant-time, the cookie is `HttpOnly`, `SameSite=Lax`, `Secure` in production
and expires after 30 days. There is no session table — the signature is the
session.

`requireAuth()` guards every route handler except `/api/share/:token` (public
by design) and `/api/uploads/*` (images referenced by shared notes must load
without a cookie). Upload filenames are unguessable, which is the same security
model as the share token itself.

## 7. UI structure

```
src/components/hyper/
  App.tsx          client shell: notes state, autosave, modals, shortcuts
  Sidebar.tsx      search, sort, list, context menu, footer
  SaveModal.tsx    share link, password, expiry, downloads
  SettingsModal.tsx theme, width, font size, spellcheck, sign out
  LoginScreen.tsx  password gate
  ShareView.tsx    public read-only page
  ui.tsx           IconButton, AnchoredPopover, MenuItem, usePopover
src/components/editor/
  HyperEditor.tsx  Tiptap instance, paste/drop upload, bubble menu
  Toolbar.tsx      all formatting buttons and dropdowns
  CodeBlockView.tsx language bar + copy button
  extensions.ts    extension list, colours, lowlight setup
  Calculation.ts   inline maths plugin
  upload.ts        shared upload helper
```

The layout is a CSS grid-free flexbox: a 330 px sidebar and a main column with
a 68 px header, a 50 px toolbar and a scrolling editor. The whole app sits in a
rounded frame with a 20 px margin and a coloured glow behind it, matching the
reference screenshot. Theming is a set of CSS variables (`--app`, `--app-border`,
`--app-fg`, …) swapped by the `.dark` class from `next-themes`; Tailwind 4 maps
them to `bg-app`, `text-app-fg` utilities.

Settings (theme, width, font size, spellcheck) are stored in `localStorage`
under `hn:settings`; they are cosmetic and not part of the server data.

## 8. Performance and weight

- **Server**: one Node process, Prisma in-process, SQLite. No connections to
  keep warm, no background workers.
- **Client**: Tiptap + React + lowlight with 20 grammars; the code-block
  languages are the largest optional chunk. DM Sans is two woff2 files
  (63 KB + 76 KB) served from `/public/fonts`.
- **API**: list notes is one query with a five-column select; autosave is one
  `UPDATE` by primary key. The sidebar search runs client-side over the note
  text already loaded, so it is instant and works offline after the first load.
- **Images** are served with `Cache-Control: public, max-age=31536000,
  immutable` because their filenames are unique.
- The page is `force-dynamic`: it depends on the session cookie and the note
  list, so it must not be statically cached.

## 9. Testing

The repo includes Playwright scripts used during development under `scripts/`
(not part of the production bundle):

- `test_app.py` — typing, formatting, save modal, share link, delete
- `test_ui.py` — settings, help, light theme, mobile drawer
- `test_share.py` — password-protected share and `.txt` export
- `test_bubble.py` — selection menu and table insertion
- `test_image.py` — upload through the file picker
- `test_calc.py` — inline calculation
- `test_persist.py` — reload and reopen a note

They assume the dev server on `http://localhost:3000` and a clean database.

## 10. Deliberate omissions

These are features of the hosted product that do not make sense for a
single-user self-hosted app, or that were cut to keep it small:

- **Google sign-in and cross-device accounts** — there is one user: you.
- **Custom theme builder / premium themes** — light, dark and system are enough;
  the CSS variables make adding a theme a ten-line change.
- **Live collaborative editing** — no WebSocket layer; autosave is per-client.
- **Note versions / trash** — `updatedAt` and the browser's undo history only.
- **Server-side HTML sanitisation** — the only writer is the authenticated
  owner. Add `sanitize-html` if you ever allow multiple writers.

## 11. Extension ideas

- A `GET /api/notes/:id?format=md` markdown export (Tiptap has a
  `generateMarkdown` helper in `@tiptap/markdown`).
- Full-text search with SQLite `fts5` for very large note collections.
- A `docker-compose.yml` with a volume for `DATA_DIR` for people who prefer
  containers.
- End-to-end encryption: encrypt `content` with a key derived from the user's
  password and only decrypt in the browser. It would make the server unable to
  render share pages, so it is a deliberate trade-off.
