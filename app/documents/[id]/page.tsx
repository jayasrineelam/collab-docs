'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import ShareModal from '@/components/ShareModal';
import VersionHistory from '@/components/VersionHistory';
import AttachmentsPanel from '@/components/AttachmentsPanel';

const RichEditor = dynamic(() => import('@/components/Editor'), { ssr: false });

interface ShareEntry { id: string; name: string; email: string; }
interface DocData {
  id: string; title: string; content: string;
  owner: { id: string; name: string; email: string };
  shares: ShareEntry[]; isOwner: boolean; updated_at: string;
}
interface CurrentUser { id: string; name: string; email: string; }

type Panel = 'history' | 'attachments' | null;

export default function DocumentPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const docId = params.id;

  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [doc, setDoc] = useState<DocData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'unsaved' | 'error'>('saved');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [showShare, setShowShare] = useState(false);
  const [activePanel, setActivePanel] = useState<Panel>(null);
  const [restoredContent, setRestoredContent] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<object[] | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/auth/me').then((r) => r.ok ? r.json() : null),
      fetch(`/api/documents/${docId}`).then((r) => {
        if (r.status === 401) { router.replace('/login'); return null; }
        if (!r.ok) { setError('Document not found or access denied'); return null; }
        return r.json();
      }),
    ]).then(([meData, docData]) => {
      if (meData) setCurrentUser(meData.user);
      if (docData) setDoc(docData);
    }).finally(() => setLoading(false));
  }, [docId, router]);

  const handleSave = useCallback(async (content: string) => {
    setSaving(true);
    setSaveStatus('unsaved');
    try {
      const res = await fetch(`/api/documents/${docId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
      setSaveStatus(res.ok ? 'saved' : 'error');
      if (res.ok) setDoc((prev) => prev ? { ...prev, content } : prev);
    } catch { setSaveStatus('error'); }
    finally { setSaving(false); }
  }, [docId]);

  async function saveTitle() {
    const t = titleDraft.trim();
    if (!t || t === doc?.title) { setEditingTitle(false); return; }
    const res = await fetch(`/api/documents/${docId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: t }),
    });
    if (res.ok) setDoc((prev) => prev ? { ...prev, title: t } : prev);
    setEditingTitle(false);
  }

  async function refreshShares() {
    const res = await fetch(`/api/documents/${docId}`);
    if (res.ok) {
      const data = await res.json();
      setDoc((prev) => prev ? { ...prev, shares: data.shares } : prev);
    }
  }

  function handleRestore(content: string) {
    setDoc((prev) => prev ? { ...prev, content } : prev);
    setRestoredContent(content);
    setSaveStatus('saved');
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch(`/api/documents/${docId}/import`, {
      method: 'POST',
      body: formData,
    });

    if (res.ok) {
      const data = await res.json();
      setPendingImport(data.nodes);
    } else {
      const data = await res.json();
      alert(data.error || 'Import failed');
    }
    e.target.value = '';
  }

  function togglePanel(p: Panel) {
    setActivePanel((cur) => cur === p ? null : p);
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="text-gray-400">Loading…</div></div>;

  if (error || !doc) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-gray-500">{error || 'Document not found'}</p>
        <button onClick={() => router.push('/')} className="text-blue-600 hover:underline text-sm">← Back to documents</button>
      </div>
    );
  }

  const hasPanel = activePanel !== null;

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-10">
        <div className="px-4 h-14 flex items-center gap-3">
          <button onClick={() => router.push('/')} className="text-gray-400 hover:text-gray-600 flex-shrink-0 p-1" title="Back">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <div className="flex items-center gap-2 flex-1 min-w-0">
            {editingTitle ? (
              <form onSubmit={(e) => { e.preventDefault(); saveTitle(); }} className="flex items-center gap-2">
                <input autoFocus value={titleDraft} onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={saveTitle}
                  className="text-base font-medium border-b-2 border-blue-500 focus:outline-none bg-transparent px-1" />
              </form>
            ) : (
              <button onClick={() => { setTitleDraft(doc.title); setEditingTitle(true); }}
                className="text-base font-medium text-gray-900 hover:text-blue-600 transition-colors truncate text-left" title="Click to rename">
                {doc.title}
              </button>
            )}
            {!doc.isOwner && (
              <span className="flex-shrink-0 text-xs bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full border border-purple-100">
                Shared by {doc.owner.name}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <span className={`text-xs ${saveStatus === 'saved' ? 'text-green-500' : saveStatus === 'error' ? 'text-red-500' : 'text-gray-400'}`}>
              {saving ? 'Saving…' : saveStatus === 'saved' ? 'Saved' : saveStatus === 'error' ? 'Save failed' : 'Unsaved'}
            </span>

            {/* Import into draft */}
            <label className="flex items-center gap-1.5 text-sm border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors text-gray-600 cursor-pointer"
              title="Import .txt, .md, or .docx file at cursor">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Import
              <input ref={importRef} type="file" accept=".txt,.md,.docx" onChange={handleImport} className="hidden" />
            </label>

            {/* Attachments */}
            <button onClick={() => togglePanel('attachments')}
              className={`flex items-center gap-1.5 text-sm border px-3 py-1.5 rounded-lg transition-colors ${activePanel === 'attachments' ? 'bg-green-50 border-green-200 text-green-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
              </svg>
              Files
            </button>

            {/* History */}
            <button onClick={() => togglePanel('history')}
              className={`flex items-center gap-1.5 text-sm border px-3 py-1.5 rounded-lg transition-colors ${activePanel === 'history' ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              History
            </button>

            {doc.isOwner && (
              <button onClick={() => setShowShare(true)}
                className="flex items-center gap-1.5 text-sm border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors text-gray-600">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                </svg>
                Share
                {doc.shares.length > 0 && (
                  <span className="bg-blue-100 text-blue-700 text-xs px-1.5 py-0.5 rounded-full">{doc.shares.length}</span>
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Editor + side panel */}
      <div className="flex flex-1 overflow-hidden">
        <div className={`flex-1 overflow-hidden transition-all ${hasPanel ? 'mr-80' : ''}`}>
          <div className="h-full max-w-4xl mx-auto w-full bg-white shadow-sm border-x border-gray-100">
            <RichEditor
              key={restoredContent ?? 'default'}
              content={restoredContent ?? doc.content}
              onSave={handleSave}
              saving={saving}
              pendingImport={pendingImport}
              onImportConsumed={() => setPendingImport(null)}
            />
          </div>
        </div>

        {activePanel === 'history' && currentUser && (
          <VersionHistory
            docId={doc.id}
            currentUserId={currentUser.id}
            onRestore={handleRestore}
            onClose={() => setActivePanel(null)}
          />
        )}

        {activePanel === 'attachments' && (
          <AttachmentsPanel
            docId={doc.id}
            isOwner={doc.isOwner}
            onClose={() => setActivePanel(null)}
          />
        )}
      </div>

      {showShare && (
        <ShareModal docId={doc.id} shares={doc.shares}
          onClose={() => setShowShare(false)} onUpdate={refreshShares} />
      )}
    </div>
  );
}
