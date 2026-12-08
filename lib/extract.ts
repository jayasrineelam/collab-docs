import mammoth from 'mammoth';

export type TiptapNode = { type: string; attrs?: object; content?: TiptapNode[]; marks?: object[] };

function textNode(text: string): TiptapNode {
  return { type: 'text', text } as unknown as TiptapNode;
}

/** Convert raw text (txt / md) lines into Tiptap nodes */
function textToNodes(raw: string, isMd: boolean): TiptapNode[] {
  const lines = raw.split('\n');
  const nodes: TiptapNode[] = [];

  for (const line of lines) {
    if (isMd) {
      const h1 = line.match(/^# (.+)/);
      const h2 = line.match(/^## (.+)/);
      const h3 = line.match(/^### (.+)/);
      const ul = line.match(/^[-*] (.+)/);
      if (h1) { nodes.push({ type: 'heading', attrs: { level: 1 }, content: [textNode(h1[1])] }); continue; }
      if (h2) { nodes.push({ type: 'heading', attrs: { level: 2 }, content: [textNode(h2[1])] }); continue; }
      if (h3) { nodes.push({ type: 'heading', attrs: { level: 3 }, content: [textNode(h3[1])] }); continue; }
      if (ul) {
        nodes.push({ type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [textNode(ul[1])] }] }] });
        continue;
      }
    }
    if (line.trim()) {
      nodes.push({ type: 'paragraph', content: [textNode(line)] });
    } else if (nodes.length > 0) {
      nodes.push({ type: 'paragraph' });
    }
  }

  return nodes.length > 0 ? nodes : [{ type: 'paragraph' }];
}

/** Very small HTML-to-Tiptap converter for mammoth output */
function htmlToNodes(html: string): TiptapNode[] {
  const nodes: TiptapNode[] = [];

  // Split on block-level tags
  const blocks = html.split(/(?=<(?:h[1-6]|p|ul|ol|li)\b)/i);

  for (const block of blocks) {
    const h = block.match(/^<h([1-6])[^>]*>([\s\S]*?)<\/h[1-6]>/i);
    const p = block.match(/^<p[^>]*>([\s\S]*?)<\/p>/i);
    const ul = block.match(/^<ul[^>]*>([\s\S]*?)<\/ul>/i);
    const ol = block.match(/^<ol[^>]*>([\s\S]*?)<\/ol>/i);

    if (h) {
      const level = parseInt(h[1]);
      const text = stripTags(h[2]).trim();
      if (text) nodes.push({ type: 'heading', attrs: { level }, content: [textNode(text)] });
      continue;
    }
    if (p) {
      const text = stripTags(p[1]).trim();
      if (text) nodes.push({ type: 'paragraph', content: [textNode(text)] });
      continue;
    }
    if (ul || ol) {
      const src = (ul || ol)![1];
      const items = extractListItems(src);
      if (items.length > 0) {
        nodes.push({ type: ul ? 'bulletList' : 'orderedList', content: items });
      }
      continue;
    }
  }

  return nodes.length > 0 ? nodes : [{ type: 'paragraph' }];
}

function extractListItems(html: string): TiptapNode[] {
  const results: TiptapNode[] = [];
  const re = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    results.push({
      type: 'listItem',
      content: [{ type: 'paragraph', content: [textNode(stripTags(m[1]).trim())] }],
    });
  }
  return results;
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, '');
}

export interface ExtractResult {
  tiptapJson: string;
  title: string;
}

export async function extractFile(file: File): Promise<ExtractResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const title = file.name.replace(/\.[^/.]+$/, '') || 'Untitled';

  if (!['txt', 'md', 'docx'].includes(ext)) {
    throw new Error('Only .txt, .md, and .docx files are supported');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('File must be under 10 MB');
  }

  let nodes: TiptapNode[];

  if (ext === 'docx') {
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const result = await mammoth.convertToHtml({ buffer });
    nodes = htmlToNodes(result.value);
  } else {
    const text = await file.text();
    nodes = textToNodes(text, ext === 'md');
  }

  return {
    title,
    tiptapJson: JSON.stringify({ type: 'doc', content: nodes }),
  };
}
