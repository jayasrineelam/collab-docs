/**
 * Integration tests for the document sharing model.
 * Uses an in-memory SQLite database — no server required.
 */
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';

function buildDb() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE documents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '{"type":"doc","content":[{"type":"paragraph"}]}',
      owner_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (owner_id) REFERENCES users(id)
    );
    CREATE TABLE document_shares (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(document_id, user_id),
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);

  return db;
}

function createUser(db: Database.Database, email: string, name: string) {
  const id = randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, email, name, bcrypt.hashSync('password123', 1), now);
  return id;
}

function createDoc(db: Database.Database, title: string, ownerId: string) {
  const id = randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO documents (id, title, content, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, title, '{"type":"doc","content":[{"type":"paragraph"}]}', ownerId, now, now);
  return id;
}

function shareDoc(db: Database.Database, docId: string, userId: string) {
  db.prepare(
    'INSERT INTO document_shares (id, document_id, user_id, created_at) VALUES (?, ?, ?, ?)'
  ).run(randomUUID(), docId, userId, new Date().toISOString());
}

function canAccess(db: Database.Database, docId: string, userId: string): boolean {
  const doc = db.prepare('SELECT owner_id FROM documents WHERE id = ?').get(docId) as { owner_id: string } | undefined;
  if (!doc) return false;
  if (doc.owner_id === userId) return true;
  const share = db.prepare(
    'SELECT id FROM document_shares WHERE document_id = ? AND user_id = ?'
  ).get(docId, userId);
  return !!share;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('Document sharing model', () => {
  let db: Database.Database;
  let aliceId: string;
  let bobId: string;
  let charlieId: string;
  let docId: string;

  beforeEach(() => {
    db = buildDb();
    aliceId = createUser(db, 'alice@example.com', 'Alice');
    bobId = createUser(db, 'bob@example.com', 'Bob');
    charlieId = createUser(db, 'charlie@example.com', 'Charlie');
    docId = createDoc(db, 'Alice\'s Doc', aliceId);
  });

  afterEach(() => {
    db.close();
  });

  test('owner can access their own document', () => {
    expect(canAccess(db, docId, aliceId)).toBe(true);
  });

  test('unshared user cannot access document', () => {
    expect(canAccess(db, docId, bobId)).toBe(false);
    expect(canAccess(db, docId, charlieId)).toBe(false);
  });

  test('shared user can access document', () => {
    shareDoc(db, docId, bobId);
    expect(canAccess(db, docId, bobId)).toBe(true);
  });

  test('sharing with one user does not grant access to others', () => {
    shareDoc(db, docId, bobId);
    expect(canAccess(db, docId, charlieId)).toBe(false);
  });

  test('revoking access removes it correctly', () => {
    shareDoc(db, docId, bobId);
    expect(canAccess(db, docId, bobId)).toBe(true);

    db.prepare(
      'DELETE FROM document_shares WHERE document_id = ? AND user_id = ?'
    ).run(docId, bobId);

    expect(canAccess(db, docId, bobId)).toBe(false);
  });

  test('deleting a document cascades to remove shares', () => {
    shareDoc(db, docId, bobId);
    db.prepare('DELETE FROM documents WHERE id = ?').run(docId);

    const shares = db.prepare('SELECT * FROM document_shares WHERE document_id = ?').all(docId);
    expect(shares).toHaveLength(0);
  });

  test('duplicate share is rejected by unique constraint', () => {
    shareDoc(db, docId, bobId);
    expect(() => shareDoc(db, docId, bobId)).toThrow();
  });

  test('document content updates correctly', () => {
    const newContent = JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] }] });
    db.prepare('UPDATE documents SET content = ?, updated_at = ? WHERE id = ?')
      .run(newContent, new Date().toISOString(), docId);

    const updated = db.prepare('SELECT content FROM documents WHERE id = ?').get(docId) as { content: string };
    expect(JSON.parse(updated.content).content[0].content[0].text).toBe('Hello');
  });

  test('password hash is not stored in plaintext', () => {
    const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(aliceId) as { password_hash: string };
    expect(user.password_hash).not.toBe('password123');
    expect(bcrypt.compareSync('password123', user.password_hash)).toBe(true);
  });
});
