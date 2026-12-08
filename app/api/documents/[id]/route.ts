import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { randomUUID } from 'crypto';
import type { DocumentRow } from '@/lib/db';

const MAX_VERSIONS = 50;

async function checkAccess(docId: string, userId: string) {
  const db = getDb();
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(docId) as DocumentRow | undefined;
  if (!doc) return { doc: null, canAccess: false, isOwner: false };

  if (doc.owner_id === userId) return { doc, canAccess: true, isOwner: true };

  const share = db.prepare(
    'SELECT * FROM document_shares WHERE document_id = ? AND user_id = ?'
  ).get(docId, userId);

  return { doc, canAccess: !!share, isOwner: false };
}

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { doc, canAccess, isOwner } = await checkAccess(params.id, user.id);
  if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });
  if (!canAccess) return NextResponse.json({ error: 'Access denied' }, { status: 403 });

  const db = getDb();
  const owner = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(doc.owner_id);
  const shares = db.prepare(`
    SELECT u.id, u.name, u.email
    FROM document_shares ds
    JOIN users u ON ds.user_id = u.id
    WHERE ds.document_id = ?
  `).all(params.id);

  return NextResponse.json({ ...doc, owner, shares, isOwner });
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { doc, canAccess } = await checkAccess(params.id, user.id);
  if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });
  if (!canAccess) return NextResponse.json({ error: 'Access denied' }, { status: 403 });

  const body = await request.json();
  const db = getDb();
  const now = new Date().toISOString();

  const updates: string[] = [];
  const values: unknown[] = [];

  if (body.title !== undefined) {
    const t = body.title?.trim();
    if (!t) return NextResponse.json({ error: 'Title cannot be empty' }, { status: 400 });
    updates.push('title = ?');
    values.push(t);
  }

  const newContent = body.content !== undefined
    ? (typeof body.content === 'string' ? body.content : JSON.stringify(body.content))
    : null;

  if (newContent !== null) {
    updates.push('content = ?');
    values.push(newContent);
  }

  if (updates.length === 0) {
    return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
  }

  updates.push('updated_at = ?');
  values.push(now, params.id);

  db.prepare(`UPDATE documents SET ${updates.join(', ')} WHERE id = ?`).run(...values);

  // Record a version snapshot when content changes
  if (newContent !== null) {
    const currentDoc = db.prepare('SELECT title FROM documents WHERE id = ?').get(params.id) as { title: string };
    db.prepare(`
      INSERT INTO document_versions (id, document_id, content, title, saved_by, saved_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(randomUUID(), params.id, newContent, currentDoc.title, user.id, now);

    // Keep only the last MAX_VERSIONS versions per document
    db.prepare(`
      DELETE FROM document_versions
      WHERE document_id = ? AND id NOT IN (
        SELECT id FROM document_versions
        WHERE document_id = ?
        ORDER BY saved_at DESC
        LIMIT ?
      )
    `).run(params.id, params.id, MAX_VERSIONS);
  }

  const updated = db.prepare('SELECT * FROM documents WHERE id = ?').get(params.id);
  return NextResponse.json(updated);
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(params.id) as DocumentRow | undefined;
  if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });
  if (doc.owner_id !== user.id) return NextResponse.json({ error: 'Only the owner can delete' }, { status: 403 });

  db.prepare('DELETE FROM documents WHERE id = ?').run(params.id);
  return NextResponse.json({ success: true });
}
