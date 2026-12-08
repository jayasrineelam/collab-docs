/**
 * GET /api/attachments/:id — download/view an attachment
 */
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import path from 'path';
import fs from 'fs';

const ATTACHMENTS_DIR = path.join(process.cwd(), 'data', 'attachments');

interface AttRow {
  id: string;
  document_id: string;
  filename: string;
  mime_type: string;
  file_path: string;
}

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const att = db.prepare('SELECT * FROM document_attachments WHERE id = ?').get(params.id) as AttRow | undefined;
  if (!att) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Verify the requesting user has access to the parent document
  const isOwner = !!(db.prepare('SELECT id FROM documents WHERE id = ? AND owner_id = ?').get(att.document_id, user.id));
  const isShared = !!(db.prepare(
    'SELECT id FROM document_shares WHERE document_id = ? AND user_id = ?'
  ).get(att.document_id, user.id));

  if (!isOwner && !isShared) return NextResponse.json({ error: 'Access denied' }, { status: 403 });

  const filePath = path.join(ATTACHMENTS_DIR, att.file_path);
  if (!fs.existsSync(filePath)) return NextResponse.json({ error: 'File not found on disk' }, { status: 404 });

  const buffer = fs.readFileSync(filePath);
  return new NextResponse(buffer, {
    headers: {
      'Content-Type': att.mime_type,
      'Content-Disposition': `attachment; filename="${encodeURIComponent(att.filename)}"`,
      'Content-Length': buffer.length.toString(),
    },
  });
}
