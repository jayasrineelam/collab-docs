/**
 * POST /api/documents/:id/import
 * Upload a file and return its Tiptap JSON nodes to be inserted
 * at the cursor position in an existing document.
 */
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { extractFile } from '@/lib/extract';
import type { DocumentRow } from '@/lib/db';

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
  if (!isOwner && !isShared) return NextResponse.json({ error: 'Access denied' }, { status: 403 });

  const formData = await request.formData();
  const file = formData.get('file') as File | null;
  if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 });

  let extracted;
  try {
    extracted = await extractFile(file);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to process file';
    return NextResponse.json({ error: msg }, { status: 415 });
  }

  // Return the inner content nodes (not the whole doc wrapper) so the
  // editor can insert them at the current cursor position.
  const parsed = JSON.parse(extracted.tiptapJson);
  return NextResponse.json({ nodes: parsed.content });
}
