import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { randomUUID } from 'crypto';
import type { DocumentRow, UserRow } from '@/lib/db';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(params.id) as DocumentRow | undefined;
  if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });
  if (doc.owner_id !== user.id) {
    return NextResponse.json({ error: 'Only the owner can share this document' }, { status: 403 });
  }

  const body = await request.json();
  const email = body?.email?.trim().toLowerCase();
  if (!email) return NextResponse.json({ error: 'Email is required' }, { status: 400 });

  const target = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(email) as UserRow | undefined;
  if (!target) return NextResponse.json({ error: 'No user found with that email' }, { status: 404 });
  if (target.id === user.id) {
    return NextResponse.json({ error: 'You cannot share a document with yourself' }, { status: 400 });
  }

  const existing = db.prepare(
    'SELECT id FROM document_shares WHERE document_id = ? AND user_id = ?'
  ).get(params.id, target.id);

  if (existing) {
    return NextResponse.json({ error: 'Already shared with this user' }, { status: 409 });
  }

  db.prepare(
    'INSERT INTO document_shares (id, document_id, user_id, created_at) VALUES (?, ?, ?, ?)'
  ).run(randomUUID(), params.id, target.id, new Date().toISOString());

  return NextResponse.json({ success: true, sharedWith: { name: target.name, email: target.email } });
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(params.id) as DocumentRow | undefined;
  if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });
  if (doc.owner_id !== user.id) return NextResponse.json({ error: 'Only the owner can manage sharing' }, { status: 403 });

  const body = await request.json();
  db.prepare(
    'DELETE FROM document_shares WHERE document_id = ? AND user_id = ?'
  ).run(params.id, body.userId);

  return NextResponse.json({ success: true });
}
