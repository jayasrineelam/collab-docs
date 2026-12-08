'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

interface Doc {
  id: string;
  title: string;
  owner_name: string;
  updated_at: string;
  access_type: 'owned' | 'shared';
}

interface User {
  id: string;
  name: string;
  email: string;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function DocCard({ doc, onDelete }: { doc: Doc; onDelete: (id: string) => void }) {
  const router = useRouter();
  const isOwned = doc.access_type === 'owned';

  return (
    <div
      className="group relative bg-white rounded-xl border border-gray-100 hover:border-blue-200 hover:shadow-md transition-all cursor-pointer p-4"
      onClick={() => router.push(`/documents/${doc.id}`)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3 min-w-0">
          <div className={`mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${isOwned ? 'bg-blue-50' : 'bg-purple-50'}`}>
            <svg className={`w-4 h-4 ${isOwned ? 'text-blue-600' : 'text-purple-600'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h3 className="font-medium text-gray-900 truncate">{doc.title}</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              {isOwned ? 'You' : doc.owner_name} · {formatDate(doc.updated_at)}
            </p>
          </div>
        </div>
        {!isOwned && (
          <span className="flex-shrink-0 text-xs bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full border border-purple-100">
            Shared
          </span>
        )}
      </div>
      {isOwned && (
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(doc.id); }}
          className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-500 transition-all text-lg leading-none p-1"
          title="Delete"
        >
          ×
        </button>
      )}
    </div>
  );
}

export default function HomePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [owned, setOwned] = useState<Doc[]>([]);
  const [shared, setShared] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function loadDocs() {
    const r = await fetch('/api/documents');
    if (r.ok) {
      const data = await r.json();
      setOwned(data.owned || []);
      setShared(data.shared || []);
    }
  }

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then(async (data) => {
        if (!data) { router.replace('/login'); return; }
        setUser(data.user);
        await loadDocs();
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function createDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(false);
    const res = await fetch('/api/documents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: newTitle.trim() }),
    });
    const doc = await res.json();
    if (res.ok) router.push(`/documents/${doc.id}`);
  }

  async function deleteDoc(id: string) {
    if (!confirm('Delete this document? This cannot be undone.')) return;
    await fetch(`/api/documents/${id}`, { method: 'DELETE' });
    setOwned((prev) => prev.filter((d) => d.id !== id));
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body: formData });
    const data = await res.json();
    if (!res.ok) {
      setUploadError(data.error || 'Upload failed');
    } else {
      router.push(`/documents/${data.id}`);
    }
    e.target.value = '';
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-400">Loading…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-100 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <span className="font-semibold text-gray-900">CollabDocs</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500 hidden sm:block">{user?.name}</span>
            <button onClick={logout} className="text-sm text-gray-500 hover:text-gray-800 transition-colors">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3 mb-8">
          {creating ? (
            <form onSubmit={createDoc} className="flex gap-2 items-center">
              <input
                autoFocus
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Document title"
                className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-56"
              />
              <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
                Create
              </button>
              <button type="button" onClick={() => setCreating(false)} className="px-3 py-2 text-sm text-gray-500 hover:text-gray-700">
                Cancel
              </button>
            </form>
          ) : (
            <button
              onClick={() => { setCreating(true); setNewTitle(''); }}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors shadow-sm"
            >
              <span className="text-lg leading-none">+</span> New document
            </button>
          )}

          <label className="flex items-center gap-2 border border-gray-200 bg-white px-4 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Upload .txt, .md, or .docx
            <input ref={fileInputRef} type="file" accept=".txt,.md,.docx" onChange={handleUpload} className="hidden" />
          </label>
          {uploadError && <span className="text-sm text-red-500">{uploadError}</span>}
        </div>

        {/* My Documents */}
        <section className="mb-10">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
            My documents ({owned.length})
          </h2>
          {owned.length === 0 ? (
            <div className="bg-white rounded-xl border border-dashed border-gray-200 p-10 text-center text-gray-400 text-sm">
              No documents yet. Create one or upload a .txt / .md file to get started.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {owned.map((doc) => (
                <DocCard key={doc.id} doc={doc} onDelete={deleteDoc} />
              ))}
            </div>
          )}
        </section>

        {/* Shared with me */}
        {shared.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
              Shared with me ({shared.length})
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {shared.map((doc) => (
                <DocCard key={doc.id} doc={doc} onDelete={deleteDoc} />
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
