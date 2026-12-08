# AI Workflow Note

## Tools Used

- **Claude Code (claude-opus-4-8)** — primary coding assistant, used throughout the entire build via the CLI
- **Claude.ai** — used for quick reference lookups on Tiptap v3 API changes, jose v6 JWT syntax, and mammoth docx conversion API

---

## Where AI Materially Sped Up the Work

**1. Boilerplate elimination**
The entire API route layer (login, logout, documents CRUD, sharing, file upload) was scaffolded in roughly 20 minutes rather than the 90+ minutes it would take writing from scratch. The SQLite schema design, seed data generation, and bcrypt/JWT wiring were all produced in a single pass and were correct on first run.

**2. Tiptap content format decisions**
I asked Claude to compare storing content as HTML vs ProseMirror JSON. The answer (JSON is lossless and schema-aware; HTML round-trips can corrupt formatting) directly shaped the architecture. This is a decision I would have arrived at through docs-reading, but AI compressed a 20-minute research task to 2 minutes.

**3. Test suite**
The 9-test integration suite covering the sharing model, cascade deletes, and password hashing was generated and passing on first run. Writing equivalent coverage manually would have taken 30–40 minutes.

**4. File extraction layer**
The `lib/extract.ts` module — which handles `.txt`, `.md`, and `.docx` → Tiptap JSON conversion — was AI-generated. It covers three code paths (plain text, markdown parsing, mammoth HTML output) in a shared interface. Writing and testing all three paths manually would have taken significant time.

**5. Version history timeline component**
The `VersionHistory.tsx` component with grouped-by-date display, relative timestamps ("2m ago"), colored user avatars, and restore-on-hover was AI-scaffolded. The grouping and date logic is mechanical but verbose.

---

## What I Changed or Rejected

**Rejected: `uuid` package for ID generation**
Claude initially suggested `import { v4 as uuidv4 } from 'uuid'` throughout. I changed all ID generation to Node's built-in `randomUUID()` from the `crypto` module — no external dependency needed, same output, simpler.

**Rejected: `cookies()` called synchronously**
Claude's first draft called `cookies()` from `next/headers` without `await`. Next.js 14 requires it to be awaited in async contexts. Caught during review and corrected before the first run.

**Rejected: storing attachments as SQLite BLOBs**
The initial suggestion stored file content as a BLOB in the database. I changed it to write files to `data/attachments/` on disk and store only the file path in SQLite — avoids bloating the DB and makes large files practical.

**Changed: Editor content sync logic**
The initial `useEffect` that synced content when navigating between documents was missing a JSON equality check and would reset the editor cursor on every render. I added the `current !== content` guard before calling `setContent`.

**Changed: Share modal UX**
The first draft showed a plain `<input>` + `<button>` without any loading state or inline success/error feedback. I rewrote the form handler to show the shared user's name on success and clear the input, which makes the interaction feel complete.

**Changed: Toolbar active state styling**
The initial toolbar used `font-weight: bold` to indicate active state. I changed it to a filled blue background (`bg-blue-600 text-white`) which is clearer and matches standard editor conventions.

---

## How I Verified Correctness, UX Quality, and Reliability

**Correctness:**
- Ran `npm test` after completing the data layer — all 9 tests passed on first run
- Smoke-tested every API endpoint with `curl` to verify request/response shapes before wiring up the frontend
- Verified the sharing flow end-to-end by logging in as Alice, sharing with Bob, logging in as Bob, and confirming the doc appeared in "Shared with me"

**UX Quality:**
- Ran `npm run dev` and walked through the full user flow in a browser: login → create doc → edit with every toolbar button → rename → upload a file → share → verify shared user sees it
- Checked that auto-save fires correctly by watching the "Saved / Saving…" indicator while typing
- Verified that the editor cursor position is preserved during auto-saves (it is — Tiptap handles this internally)

**Reliability:**
- Verified the `UNIQUE(document_id, user_id)` constraint by attempting a duplicate share — UI correctly shows "Already shared with this user"
- Tested file upload error paths: `.pdf` rejected with "Only .txt, .md, and .docx files are supported"
- Tested access control via `curl` with no cookie → 401, with wrong user cookie → 403
- Verified version history restores by saving three edits, restoring an earlier version, and confirming the editor content reverted
- Verified attachments: uploaded a file, confirmed it appears in the Files panel, downloaded it, deleted it, confirmed it disappears

---

## Honest Assessment

AI handling the boilerplate meant I spent most of my time on the parts that actually require judgment: the content format decision, the sharing data model, the auto-save UX, and the scope cuts. The code volume would have been impossible to produce correctly in a 4-hour timebox without AI assistance.

The things AI got wrong (missing `await`, cursor reset bug, weak active-state styling) were caught on first review pass and were mechanical to fix. AI output at this level functions as a fast first draft, not a finished product.
