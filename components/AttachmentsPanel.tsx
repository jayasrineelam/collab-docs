'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

interface Attachment {
  id: string;
  filename: string;
  size: number;
  mime_type: string;
  created_at: string;
  uploaded_by_name: string;
}

interface AttachmentsPanelProps {
  docId: string;
  isOwner: boolean;
  onClose: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function fileIcon(mime: string): string {
  if (mime.startsWith('image/')) return '🖼';
  if (mime === 'application/pdf') return '📄';
  if (mime.includes('word') || mime.includes('docx')) return '📝';
  if (mime.startsWith('text/')) return '📃';
  return '📎';
}

export default function AttachmentsPanel({ docId, isOwner, onClose }: AttachmentsPanelProps) {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadAttachments = useCallback(async () => {
    const res = await fetch(`/api/documents/${docId}/attachments`);
    if (res.ok) {
      const data = await res.json();
      setAttachments(data.attachments || []);
    }
    setLoading(false);
  }, [docId]);

  useEffect(() => { loadAttachments(); }, [loadAttachments]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);

    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch(`/api/documents/${docId}/attachments`, {
      method: 'POST',
      body: formData,
    });

    if (res.ok) {
      await loadAttachments();
    } else {
      const data = await res.json();
      setError(data.error || 'Upload failed');
    }
    setUploading(false);
    e.target.value = '';
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Remove attachment "${name}"?`)) return;
    await fetch(`/api/documents/${docId}/attachments`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ attachmentId: id }),
    });
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }

  return (
    <div className="fixed inset-y-0 right-0 w-72 bg-white border-l border-gray-100 shadow-xl z-20 flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <div>
          <h2 className="font-semibold text-gray-900 text-sm">Attachments</h2>
          <p className="text-xs text-gray-400 mt-0.5">Files linked to this document</p>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none p-1">×</button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {loading ? (
          <p className="text-sm text-gray-400 text-center py-6">Loading…</p>
        ) : attachments.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-6">No attachments yet.</p>
        ) : (
          attachments.map((att) => (
            <div key={att.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg group">
              <span className="text-xl flex-shrink-0">{fileIcon(att.mime_type)}</span>
              <div className="flex-1 min-w-0">
                <a
                  href={`/api/attachments/${att.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-blue-600 hover:underline truncate block"
                >
                  {att.filename}
                </a>
                <p className="text-xs text-gray-400 mt-0.5">
                  {formatBytes(att.size)} · {att.uploaded_by_name}
                </p>
              </div>
              {isOwner && (
                <button
                  onClick={() => handleDelete(att.id, att.filename)}
                  className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-500 transition-all text-sm flex-shrink-0"
                  title="Remove"
                >
                  ×
                </button>
              )}
            </div>
          ))
        )}
        {error && <p className="text-sm text-red-500">{error}</p>}
      </div>

      <div className="p-4 border-t border-gray-100">
        <label className={`flex items-center justify-center gap-2 w-full border-2 border-dashed border-gray-200 rounded-lg py-3 text-sm text-gray-500 hover:border-blue-300 hover:text-blue-600 cursor-pointer transition-colors ${uploading ? 'opacity-50 cursor-not-allowed' : ''}`}>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          {uploading ? 'Uploading…' : 'Attach a file'}
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleUpload}
            disabled={uploading}
            className="hidden"
          />
        </label>
        <p className="text-xs text-gray-400 text-center mt-1">Any file type · max 20 MB</p>
      </div>
    </div>
  );
}
