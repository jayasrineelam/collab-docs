/**
 * GET  /api/documents/:id/attachments  — list attachments
 * POST /api/documents/:id/attachments  — upload a new attachment
 */
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { randomUUID } from 'crypto';
import path from 'path';
import fs from 'fs';
import type { DocumentRow } from '@/lib/db';

const ATTACHMENTS_DIR = path.join(process.cwd(), 'data', 'attachments');
const MAX_ATTACHMENT_SIZE = 20 * 1024 * 1024; // 20 MB

function ensureDir() {
  if (!fs.existsSync(ATTACHMENTS_DIR)) {
    fs.mkdirSync(ATTACHMENTS_DIR, { recursive: true });
  }
}

async function requireAccess(docId: string, userId: string) {
  const db = getDb();
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(docId) as DocumentRow | undefined;
  if (!doc) return { doc: null, error: 'Document not found', status: 404 };
  const isOwner = doc.owner_id === userId;
  const isShared = !!db.prepare(
    'SELECT id FROM document_shares WHERE document_id = ? AND user_id = ?'
  ).get(docId, userId);
  if (!isOwner && !isShared) return { doc: null, error: 'Access denied', status: 403 };
  return { doc, error: null, status: 200 };
}

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { error, status } = await requireAccess(params.id, user.id);
  if (error) return NextResponse.json({ error }, { status });

  const db = getDb();
  const attachments = db.prepare(`
    SELECT a.id, a.filename, a.size, a.mime_type, a.created_at,
           u.name AS uploaded_by_name
    FROM document_attachments a
    JOIN users u ON a.uploaded_by = u.id
    WHERE a.document_id = ?
    ORDER BY a.created_at DESC
  `).all(params.id);

  return NextResponse.json({ attachments });
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { error, status } = await requireAccess(params.id, user.id);
  if (error) return NextResponse.json({ error }, { status });

  const formData = await request.formData();
  const file = formData.get('file') as File | null;
  if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 });

  if (file.size > MAX_ATTACHMENT_SIZE) {
    return NextResponse.json({ error: 'Attachment must be under 20 MB' }, { status: 413 });
  }

  ensureDir();

  const id = randomUUID();
  const ext = path.extname(file.name);
  const storedName = `${id}${ext}`;
  const filePath = path.join(ATTACHMENTS_DIR, storedName);

  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(filePath, buffer);

  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO document_attachments (id, document_id, filename, size, mime_type, file_path, uploaded_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, params.id, file.name, file.size, file.type || 'application/octet-stream', storedName, user.id, now);

  return NextResponse.json({
    id,
    filename: file.name,
    size: file.size,
    mime_type: file.type,
    created_at: now,
    uploaded_by_name: user.name,
  }, { status: 201 });
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(params.id) as DocumentRow | undefined;
  if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });
  if (doc.owner_id !== user.id) return NextResponse.json({ error: 'Only the owner can delete attachments' }, { status: 403 });

  const body = await request.json();
  const att = db.prepare(
    'SELECT * FROM document_attachments WHERE id = ? AND document_id = ?'
  ).get(body.attachmentId, params.id) as { file_path: string } | undefined;

  if (att) {
    const fp = path.join(ATTACHMENTS_DIR, att.file_path);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
    db.prepare('DELETE FROM document_attachments WHERE id = ?').run(body.attachmentId);
  }

  return NextResponse.json({ success: true });
}
