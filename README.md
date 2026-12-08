# CollabDocs

A lightweight collaborative document editor built with Next.js 14, Tiptap, and SQLite.

---

## Setup & Run

**Requirements:** Node.js 18+

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Demo Accounts

Three accounts are seeded automatically on first run:

| Name           | Email                  | Password    |
|----------------|------------------------|-------------|
| Alice Johnson  | alice@example.com      | password123 |
| Bob Smith      | bob@example.com        | password123 |
| Charlie Davis  | charlie@example.com    | password123 |

Use the quick-fill buttons on the login page to sign in without typing.

---

## Features

### 1. Document Creation & Editing
- Create a new document from the home page
- Click the title in the editor to rename it inline
- Rich-text toolbar: **Bold**, *Italic*, Underline, Strikethrough, H1 / H2 / H3, Bullet list, Numbered list, Blockquote, Inline code, Undo / Redo
- Content auto-saves 1.5 s after you stop typing — "Saved / Saving…" indicator in the header

### 2. File Upload (3 flows)
| Flow | Where | Supported types |
|---|---|---|
| Upload → new document | Home page "Upload" button | `.txt`, `.md`, `.docx` |
| Attach file to document | Editor → **Files** panel | Any file type, up to 20 MB |
| Import into existing draft | Editor → **Import** button | `.txt`, `.md`, `.docx` — inserted at cursor |

Markdown headings (`#`, `##`, `###`) and bullet lists are converted to rich-text nodes. `.docx` files are converted via `mammoth`.

### 3. Sharing
- Click **Share** on any document you own
- Enter another user's email to grant edit access
- Shared documents appear in a **"Shared with me"** section on the home page with a purple badge
- The editor header shows "Shared by [Name]" for documents you don't own
- The owner can revoke access at any time from the Share modal

### 4. Persistence
- All data stored in `data/collab-docs.db` (SQLite, auto-created on first run)
- Document content stored as Tiptap/ProseMirror JSON — all formatting survives page reloads
- Sharing relationships and version history persist across sessions
- Attached files stored in `data/attachments/`

### 5. Version History
- Every auto-save creates a version snapshot with the editor's name and timestamp
- Click **History** in the editor header to open the timeline panel
- Versions grouped by Today / Yesterday / date, with relative times ("2m ago")
- Hover any entry → **Restore this version** — previous content saved first, nothing lost
- Last 50 versions kept per document

---

## Running Tests

```bash
npm test
```

9 tests covering: owner access, share grant/revoke, cascade delete, duplicate-share rejection, content updates, and password hashing.

---

## Architecture Notes

**What I prioritized:**

1. **Editor first** — Tiptap stores content as ProseMirror JSON — lossless, schema-aware, no formatting corruption.

2. **SQLite over a hosted DB** — Zero infrastructure setup for reviewers. `better-sqlite3` is synchronous and fast enough for this scope. Production would swap for Postgres.

3. **JWT in httpOnly cookies** — Stateless auth, XSS-safe, no session table needed.

4. **Auto-save with debounce** — 1.5 s debounce on every keystroke. No "Save" button needed. Title saves on blur.

5. **Three upload flows** — New document, attachment, import at cursor — each with a different intent and UX.

6. **Scoped out intentionally** — Real-time multiplayer (WebSockets + CRDTs), email notifications, read-only vs edit shares, full-text search.

**Stack:** Next.js 14 (App Router) · TypeScript · Tiptap v3 · better-sqlite3 · mammoth · jose (JWT) · bcryptjs · Tailwind CSS · Jest + ts-jest

---

## Project Structure

```
app/
  api/auth/login|logout|me/        Auth endpoints
  api/documents/[id]/              Document CRUD + version recording
  api/documents/[id]/share/        Share management
  api/documents/[id]/versions/     Version history + restore
  api/documents/[id]/attachments/  Attachment upload/list/delete
  api/documents/[id]/import/       Import file into existing draft
  api/attachments/[id]/            File download
  api/upload/                      Upload file → new document
  login/                           Login page
  documents/[id]/                  Editor page
  page.tsx                         Document list (home)
components/
  Editor.tsx                       Tiptap rich-text editor
  Toolbar.tsx                      Formatting toolbar
  ShareModal.tsx                   Share management UI
  VersionHistory.tsx               Version timeline panel
  AttachmentsPanel.tsx             Attached files panel
lib/
  db.ts                            SQLite connection, schema, seed data
  auth.ts                          JWT sign/verify helpers
  extract.ts                       File → Tiptap JSON converter (.txt/.md/.docx)
__tests__/
  documents.test.ts                Sharing model integration tests
data/
  collab-docs.db                   SQLite database (auto-created, gitignored)
  attachments/                     Uploaded attachment files (gitignored)
```
