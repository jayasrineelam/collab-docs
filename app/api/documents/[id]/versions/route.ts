import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import type { DocumentRow } from '@/lib/db';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(params.id) as DocumentRow | undefined;
  if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

  // Check access — owner or shared user
  const isOwner = doc.owner_id === user.id;
  const isShared = !!db.prepare(
    'SELECT id FROM document_shares WHERE document_id = ? AND user_id = ?'
  ).get(params.id, user.id);

  if (!isOwner && !isShared) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 });
  }

  const versions = db.prepare(`
    SELECT
      dv.id,
      dv.title,
      dv.saved_at,
      u.id   AS user_id,
      u.name AS user_name,
      u.email AS user_email
    FROM document_versions dv
    JOIN users u ON dv.saved_by = u.id
    WHERE dv.document_id = ?
    ORDER BY dv.saved_at DESC
    LIMIT 50
  `).all(params.id);

  return NextResponse.json({ versions });
}

// Restore a specific version
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(params.id) as DocumentRow | undefined;
  if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

  const isOwner = doc.owner_id === user.id;
  const isShared = !!db.prepare(
    'SELECT id FROM document_shares WHERE document_id = ? AND user_id = ?'
  ).get(params.id, user.id);

  if (!isOwner && !isShared) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 });
  }

  const body = await request.json();
  const versionId = body?.versionId;
  if (!versionId) return NextResponse.json({ error: 'versionId is required' }, { status: 400 });

  const version = db.prepare(
    'SELECT * FROM document_versions WHERE id = ? AND document_id = ?'
  ).get(versionId, params.id) as { content: string; title: string } | undefined;

  if (!version) return NextResponse.json({ error: 'Version not found' }, { status: 404 });

  const now = new Date().toISOString();
  db.prepare('UPDATE documents SET content = ?, updated_at = ? WHERE id = ?')
    .run(version.content, now, params.id);

  // Record the restore as a new version entry
  const { randomUUID } = await import('crypto');
  db.prepare(`
    INSERT INTO document_versions (id, document_id, content, title, saved_by, saved_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(randomUUID(), params.id, version.content, version.title, user.id, now);

  return NextResponse.json({ success: true, content: version.content });
}
