# Submission

## What Is Included

| File / Folder | Description |
|---|---|
| `README.md` | Local setup, demo accounts, feature list, architecture overview |
| `ARCHITECTURE.md` | Stack choices, design decisions, tradeoffs, what was left out |
| `AI_WORKFLOW.md` | AI tools used, where they helped, what was changed or rejected |
| `SUBMISSION.md` | This file |
| `app/` | Next.js App Router — pages and API routes |
| `components/` | Editor, Toolbar, ShareModal React components |
| `lib/` | Database (SQLite), auth (JWT) helpers |
| `__tests__/` | Integration test suite (9 tests) |
| `Dockerfile` | Container build for Railway / Render deployment |
| `data/` | Auto-created SQLite database (gitignored, created on first run) |

---

## Live Deployment

Deployed to: **[see VIDEO_URL.txt]**

Deploy platform: Railway (Docker + persistent filesystem for SQLite)

To deploy yourself:
1. Push this repo to GitHub
2. Create a new project on [railway.app](https://railway.app)
3. Connect the GitHub repo — Railway auto-detects the Dockerfile
4. Add a Volume mount at `/app/data` in Railway settings
5. Set `JWT_SECRET=your-secret-here` environment variable
6. Railway provides a public URL automatically

---

## Demo Credentials

| Name | Email | Password |
|---|---|---|
| Alice Johnson | alice@example.com | password123 |
| Bob Smith | bob@example.com | password123 |
| Charlie Davis | charlie@example.com | password123 |

**To demonstrate sharing:**
1. Log in as Alice → create a document → click **Share** → enter `bob@example.com`
2. Log out → log in as Bob → see the document in "Shared with me"

---

## Walkthrough Video

See `VIDEO_URL.txt` in this folder.

---

## What Works

- [x] Create, rename, delete documents
- [x] Rich-text editing: Bold, Italic, Underline, Strikethrough, H1/H2/H3, Bullet list, Numbered list, Blockquote, Code
- [x] Auto-save with status indicator (1.5s debounce)
- [x] Upload `.txt` or `.md` → becomes an editable document
- [x] Share document by email address
- [x] Revoke access from Share modal
- [x] Owned vs shared documents visually distinct on home page
- [x] SQLite persistence — documents survive page reloads
- [x] JWT auth with httpOnly cookies — sessions persist across browser restarts
- [x] 9 automated integration tests for the sharing model

## What Is Incomplete

- [ ] Real-time multiplayer (would require WebSockets + CRDT/OT)
- [ ] `.docx` file upload (`.txt` and `.md` only)
- [ ] Read-only vs edit-only share permissions (all shares are edit-access)
- [ ] Email notifications on share
- [ ] Document version history

## What I Would Build Next (2–4 More Hours)

1. **Vercel + Neon Postgres deployment** — proper hosted database with zero cold-start data loss
2. **Read/edit permission levels** — `permission TEXT DEFAULT 'edit'` column on `document_shares`, enforce in the access check helper
3. **Document version history** — store a content snapshot on each save, show a timeline sidebar
4. **Export to Markdown** — walk the Tiptap JSON and emit `.md` download
