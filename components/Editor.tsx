'use client';

import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import { useEffect, useRef, useCallback } from 'react';
import Toolbar from './Toolbar';

interface EditorProps {
  content: string;
  onSave: (content: string) => void;
  saving?: boolean;
  /** Tiptap nodes to insert at cursor (from import-into-draft) */
  pendingImport?: object[] | null;
  onImportConsumed?: () => void;
}

export default function RichEditor({ content, onSave, saving, pendingImport, onImportConsumed }: EditorProps) {
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();

  const triggerSave = useCallback(
    (json: string) => {
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => onSave(json), 1500);
    },
    [onSave]
  );

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Placeholder.configure({ placeholder: 'Start writing your document…' }),
    ],
    content: (() => {
      try {
        return content ? JSON.parse(content) : { type: 'doc', content: [{ type: 'paragraph' }] };
      } catch {
        return { type: 'doc', content: [{ type: 'paragraph' }] };
      }
    })(),
    onUpdate: ({ editor }) => {
      triggerSave(JSON.stringify(editor.getJSON()));
    },
    editorProps: {
      attributes: {
        class: 'focus:outline-none min-h-[60vh] px-16 py-10',
      },
    },
  });

  // Sync content when a version is restored
  useEffect(() => {
    if (!editor || !content) return;
    try {
      const parsed = JSON.parse(content);
      const current = JSON.stringify(editor.getJSON());
      if (current !== content) {
        editor.commands.setContent(parsed);
      }
    } catch {
      // ignore
    }
  }, [content, editor]);

  // Insert imported nodes at the current cursor position
  useEffect(() => {
    if (!editor || !pendingImport?.length) return;
    editor.chain().focus().insertContent(pendingImport).run();
    triggerSave(JSON.stringify(editor.getJSON()));
    onImportConsumed?.();
  }, [pendingImport, editor, triggerSave, onImportConsumed]);

  useEffect(() => {
    return () => clearTimeout(saveTimer.current);
  }, []);

  return (
    <div className="flex flex-col h-full bg-white">
      <Toolbar editor={editor} />
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto">
          <EditorContent editor={editor} />
        </div>
      </div>
      {saving && (
        <div className="text-xs text-gray-400 text-right px-4 py-1 border-t border-gray-100">
          Saving…
        </div>
      )}
    </div>
  );
}
