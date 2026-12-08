import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { randomUUID } from 'crypto';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();

  const owned = db.prepare(`
    SELECT d.id, d.title, d.owner_id, d.created_at, d.updated_at,
           u.name as owner_name, 'owned' as access_type
    FROM documents d
    JOIN users u ON d.owner_id = u.id
    WHERE d.owner_id = ?
    ORDER BY d.updated_at DESC
  `).all(user.id);

  const shared = db.prepare(`
    SELECT d.id, d.title, d.owner_id, d.created_at, d.updated_at,
           u.name as owner_name, 'shared' as access_type
    FROM documents d
    JOIN users u ON d.owner_id = u.id
    JOIN document_shares ds ON ds.document_id = d.id
    WHERE ds.user_id = ?
    ORDER BY d.updated_at DESC
  `).all(user.id);

  return NextResponse.json({ owned, shared });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const title = body?.title?.trim();

  if (!title) {
    return NextResponse.json({ error: 'Title is required' }, { status: 400 });
  }

  const db = getDb();
  const id = randomUUID();
  const now = new Date().toISOString();
  const defaultContent = JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] });

  db.prepare(`
    INSERT INTO documents (id, title, content, owner_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, title, defaultContent, user.id, now, now);

  return NextResponse.json({ id, title, owner_id: user.id, created_at: now, updated_at: now }, { status: 201 });
}
