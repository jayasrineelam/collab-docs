/**
 * POST /api/upload
 * Upload a .txt, .md, or .docx file → creates a new editable document.
 */
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { extractFile } from '@/lib/extract';
import { randomUUID } from 'crypto';

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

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

  const db = getDb();
  const id = randomUUID();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO documents (id, title, content, owner_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, extracted.title, extracted.tiptapJson, user.id, now, now);

  return NextResponse.json({ id, title: extracted.title }, { status: 201 });
}
