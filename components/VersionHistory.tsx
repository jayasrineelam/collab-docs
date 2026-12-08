'use client';

import { useState, useEffect } from 'react';

interface Version {
  id: string;
  title: string;
  saved_at: string;
  user_id: string;
  user_name: string;
  user_email: string;
}

interface VersionHistoryProps {
  docId: string;
  currentUserId: string;
  onRestore: (content: string) => void;
  onClose: () => void;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function fullDate(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

const AVATAR_COLORS = [
  'bg-blue-500', 'bg-purple-500', 'bg-green-500',
  'bg-orange-500', 'bg-pink-500', 'bg-teal-500',
];

function avatarColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export default function VersionHistory({ docId, currentUserId, onRestore, onClose }: VersionHistoryProps) {
  const [versions, setVersions] = useState<Version[]>([]);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/documents/${docId}/versions`)
      .then((r) => r.json())
      .then((data) => setVersions(data.versions || []))
      .finally(() => setLoading(false));
  }, [docId]);

  async function handleRestore(versionId: string) {
    if (!confirm('Restore this version? The current content will be saved first.')) return;
    setRestoring(versionId);

    const res = await fetch(`/api/documents/${docId}/versions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ versionId }),
    });

    if (res.ok) {
      const data = await res.json();
      onRestore(data.content);
      // Reload versions to show the restore entry
      const r2 = await fetch(`/api/documents/${docId}/versions`);
      const d2 = await r2.json();
      setVersions(d2.versions || []);
    }
    setRestoring(null);
  }

  // Group versions by date
  function groupByDate(versions: Version[]) {
    const groups: { label: string; items: Version[] }[] = [];
    const seen = new Set<string>();

    for (const v of versions) {
      const d = new Date(v.saved_at);
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      let label: string;
      if (d.toDateString() === today.toDateString()) label = 'Today';
      else if (d.toDateString() === yesterday.toDateString()) label = 'Yesterday';
      else label = d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

      if (!seen.has(label)) {
        seen.add(label);
        groups.push({ label, items: [] });
      }
      groups[groups.length - 1].items.push(v);
    }

    return groups;
  }

  return (
    <div className="fixed inset-y-0 right-0 w-80 bg-white border-l border-gray-100 shadow-xl z-20 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <div>
          <h2 className="font-semibold text-gray-900 text-sm">Version history</h2>
          <p className="text-xs text-gray-400 mt-0.5">Auto-saved on every edit</p>
        </div>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 text-xl leading-none p-1"
        >
          ×
        </button>
      </div>

      {/* Timeline */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-6 text-center text-gray-400 text-sm">Loading history…</div>
        ) : versions.length === 0 ? (
          <div className="p-6 text-center text-gray-400 text-sm">
            No versions yet. Start editing and they will appear here.
          </div>
        ) : (
          <div className="py-2">
            {groupByDate(versions).map((group) => (
              <div key={group.label}>
                <div className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wide sticky top-0 bg-white">
                  {group.label}
                </div>
                {group.items.map((v, idx) => (
                  <div
                    key={v.id}
                    className="relative px-4 py-3 hover:bg-gray-50 group transition-colors"
                  >
                    {/* Timeline line */}
                    {idx < group.items.length - 1 && (
                      <div className="absolute left-8 top-10 w-px h-full bg-gray-100" />
                    )}

                    <div className="flex items-start gap-3">
                      {/* Avatar */}
                      <div
                        className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-medium ${avatarColor(v.user_id)}`}
                        title={v.user_email}
                      >
                        {initials(v.user_name)}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline justify-between gap-1">
                          <span className="text-sm font-medium text-gray-800 truncate">
                            {v.user_name}
                            {v.user_id === currentUserId && (
                              <span className="ml-1 text-xs text-gray-400 font-normal">(you)</span>
                            )}
                          </span>
                          <span className="text-xs text-gray-400 flex-shrink-0" title={fullDate(v.saved_at)}>
                            {timeAgo(v.saved_at)}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">{fullDate(v.saved_at)}</p>

                        <button
                          onClick={() => handleRestore(v.id)}
                          disabled={restoring === v.id}
                          className="mt-1.5 text-xs text-blue-600 hover:text-blue-800 opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-50"
                        >
                          {restoring === v.id ? 'Restoring…' : 'Restore this version'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="px-4 py-3 border-t border-gray-100 text-xs text-gray-400 text-center">
        Last 50 versions kept
      </div>
    </div>
  );
}
