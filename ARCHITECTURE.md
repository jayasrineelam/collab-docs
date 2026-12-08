# Architecture Notes

## What I Built

CollabDocs is a full-stack collaborative document editor. Users can create, edit, and share rich-text documents. The core loop is: create a document → edit with formatting → auto-save → share by email → collaborator opens and edits their copy.

---

## Stack Choices

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 14 (App Router) | Co-locates API routes and pages; no separate backend service to run |
| Editor | Tiptap v3 | ProseMirror-based, extensible, stores content as JSON not HTML |
| Database | SQLite via better-sqlite3 | Zero-infrastructure setup for reviewers; synchronous API simplifies API routes |
| Auth | JWT in httpOnly cookie (jose) | Stateless, XSS-safe, no session table needed |
| Styling | Tailwind CSS | Utility-first, fast to iterate |
| Testing | Jest + ts-jest | Runs the sharing model against in-memory SQLite — no server mocking needed |

---

## Content Format Decision

Tiptap stores editor content as **ProseMirror JSON** (not HTML). I chose this because:

- It's lossless — no formatting survives a round-trip through HTML badly
- It's schema-aware — invalid nodes are rejected at parse time
- It's easily portable — you can render it anywhere that speaks ProseMirror

The JSON is stored as a TEXT column in SQLite and parsed back on load.

---

## Auto-Save Design

There is no "Save" button. Instead:
- Every editor `onUpdate` event debounces a `PUT /api/documents/:id` call by 1.5 seconds
- A "Saved / Saving… / Save failed" indicator in the header reflects state
- The title field saves on blur (immediate PUT on focus-out)

This matches the Google Docs mental model and removes friction.

---

## Sharing Model

```
users ─┐
       ├── documents (owner_id FK)
       └── document_shares (document_id FK, user_id FK, UNIQUE constraint)
```

- Only the owner can share or revoke access
- Shared users get full edit access (read-only is a natural next step)
- The `UNIQUE(document_id, user_id)` constraint prevents duplicate shares at the DB level, not just application level
- `ON DELETE CASCADE` on `document_shares` means deleting a document automatically removes all share records

---

## Auth Flow

1. `POST /api/auth/login` verifies bcrypt hash, returns a 7-day JWT as an httpOnly cookie
2. Every API route calls `getCurrentUser()` which reads the cookie and verifies the JWT signature
3. No middleware — auth is checked inline in each route handler (simpler to trace, easier to reason about per-route access rules)
4. `POST /api/auth/logout` clears the cookie with `maxAge: 0`

---

## File Upload

Supported: `.txt` and `.md` only (5 MB limit).

The upload route:
1. Reads the file text
2. Runs a minimal Markdown parser (headings, bullet lists → Tiptap nodes)
3. Wraps everything else as paragraph nodes
4. Inserts a new document record and redirects the user to the editor

I chose not to support `.docx` because it requires a parser library (`mammoth`, `docx`) that adds significant bundle weight and complexity for a demo feature.

---

## What I Intentionally Left Out

| Feature | Reason |
|---|---|
| Real-time collaboration (cursors, presence) | Requires WebSockets + OT/CRDT — a separate system of similar scope |
| Read-only vs edit-only shares | Straightforward to add: add a `permission` column to `document_shares` and check it in the access control helper |
| `.docx` import | Parser libraries are heavy; `.txt`/`.md` demonstrates the concept cleanly |
| Email notifications on share | Requires an email provider; outside the timebox |
| Document version history | Would store content snapshots; nice stretch feature |
| Full-text search | SQLite FTS extension would work here without changing the stack |
| Pagination | Not needed at demo scale |

---

## If I Had Another 2–4 Hours

1. **Vercel + Neon Postgres** — swap better-sqlite3 for the Neon HTTP client so the app deploys to Vercel serverlessly with a free hosted database
2. **Read-only share permissions** — one additional column and a UI toggle
3. **Document version history** — store content snapshots on each save with a diff view
4. **Export to Markdown** — walk the Tiptap JSON tree and emit Markdown
