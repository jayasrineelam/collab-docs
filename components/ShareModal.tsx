'use client';

import { useState } from 'react';

interface ShareEntry {
  id: string;
  name: string;
  email: string;
}

interface ShareModalProps {
  docId: string;
  shares: ShareEntry[];
  onClose: () => void;
  onUpdate: () => void;
}

export default function ShareModal({ docId, shares, onClose, onUpdate }: ShareModalProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleShare(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const res = await fetch(`/api/documents/${docId}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to share');
      } else {
        setSuccess(`Shared with ${data.sharedWith.name}`);
        setEmail('');
        onUpdate();
      }
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }

  async function handleRevoke(userId: string, name: string) {
    if (!confirm(`Remove access for ${name}?`)) return;

    await fetch(`/api/documents/${docId}/share`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    });
    onUpdate();
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">Share document</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="p-5 space-y-4">
          <form onSubmit={handleShare} className="flex gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email address"
              required
              className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? '…' : 'Share'}
            </button>
          </form>

          {error && <p className="text-sm text-red-600">{error}</p>}
          {success && <p className="text-sm text-green-600">{success}</p>}

          <div>
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
              People with access
            </p>
            {shares.length === 0 ? (
              <p className="text-sm text-gray-400">Not shared with anyone yet.</p>
            ) : (
              <ul className="space-y-2">
                {shares.map((s) => (
                  <li key={s.id} className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-800">{s.name}</p>
                      <p className="text-xs text-gray-500">{s.email}</p>
                    </div>
                    <button
                      onClick={() => handleRevoke(s.id, s.name)}
                      className="text-xs text-red-500 hover:text-red-700"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-blue-50 rounded-lg p-3 text-xs text-blue-700">
            Demo users you can share with:
            <ul className="mt-1 space-y-0.5 font-mono">
              <li>alice@example.com</li>
              <li>bob@example.com</li>
              <li>charlie@example.com</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
