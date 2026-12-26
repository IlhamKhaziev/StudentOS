import { Fragment } from 'react';

// Безопасный рендер Markdown в React-элементы (без dangerouslySetInnerHTML — XSS исключён).

const INLINE_SOURCE = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(__[^_\n]+__)|(\*[^*\n]+\*)|(_[^_\n]+_)|(\[[^\]\n]+\]\([^)\s]+\))/;
const SAFE_LINK = /^(https?:\/\/|mailto:)/i;

function renderInline(text, keyPrefix = 'i') {
  const nodes = [];
  let last = 0;
  let match;
  let n = 0;
  // Новый экземпляр на каждый вызов: рекурсия иначе портит lastIndex и зацикливает разбор.
  const INLINE = new RegExp(INLINE_SOURCE.source, 'g');
  // eslint-disable-next-line no-cond-assign
  while ((match = INLINE.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${n++}`;
    if (token.startsWith('`')) {
      nodes.push(<code key={key} className="rounded bg-subtle px-1 py-0.5 font-mono text-[0.85em]">{token.slice(1, -1)}</code>);
    } else if (token.startsWith('**') || token.startsWith('__')) {
      nodes.push(<strong key={key}>{renderInline(token.slice(2, -2), key)}</strong>);
    } else if (token.startsWith('[')) {
      const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      if (m && SAFE_LINK.test(m[2])) {
        nodes.push(<a key={key} href={m[2]} target="_blank" rel="noopener noreferrer" className="text-brand underline">{m[1]}</a>);
      } else {
        nodes.push(m ? m[1] : token);
      }
    } else {
      nodes.push(<em key={key}>{renderInline(token.slice(1, -1), key)}</em>);
    }
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

const LIST_ITEM = /^(\s*)([-*+]|\d+\.)\s+(.*)$/;
const TASK = /^\[( |x|X)\]\s+(.*)$/;

function parseBlocks(source) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i += 1; continue; }

    const fence = /^```(\w*)\s*$/.exec(line);
    if (fence) {
      const code = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) { code.push(lines[i]); i += 1; }
      i += 1;
      blocks.push({ type: 'code', text: code.join('\n') });
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) { blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] }); i += 1; continue; }
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { blocks.push({ type: 'hr' }); i += 1; continue; }
    if (/^>\s?/.test(line)) {
      const quote = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { quote.push(lines[i].replace(/^>\s?/, '')); i += 1; }
      blocks.push({ type: 'quote', text: quote.join('\n') });
      continue;
    }
    if (LIST_ITEM.test(line)) {
      const items = [];
      let ordered = false;
      while (i < lines.length && LIST_ITEM.test(lines[i])) {
        const [, indent, marker, rest] = LIST_ITEM.exec(lines[i]);
        ordered = ordered || /\d/.test(marker);
        const task = TASK.exec(rest);
        items.push({ line: i, level: Math.min(2, Math.floor(indent.length / 2)), text: task ? task[2] : rest, task: Boolean(task), checked: task ? task[1] !== ' ' : false });
        i += 1;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(```|#{1,3}\s|>\s?|(-{3,}|\*{3,})\s*$)/.test(lines[i]) && !LIST_ITEM.test(lines[i])) { para.push(lines[i]); i += 1; }
    if (!para.length) { para.push(line); i += 1; }
    blocks.push({ type: 'paragraph', text: para.join('\n') });
  }
  return blocks;
}

const HEADING_CLASS = { 1: 'text-2xl font-bold', 2: 'text-xl font-bold', 3: 'text-lg font-semibold' };

export default function MarkdownView({ source, onToggleTask, taskLabel }) {
  const blocks = parseBlocks(source || '');
  return (
    <div className="note-prose break-words">
      {blocks.map((b, idx) => {
        const key = `b-${idx}`;
        switch (b.type) {
          case 'heading': {
            const Tag = `h${b.level}`;
            return <Tag key={key} className={HEADING_CLASS[b.level]}>{renderInline(b.text, key)}</Tag>;
          }
          case 'code':
            return <pre key={key} className="font-mono text-xs leading-relaxed"><code>{b.text}</code></pre>;
          case 'hr':
            return <hr key={key} className="border-line" />;
          case 'quote':
            return <blockquote key={key}>{renderInline(b.text, key)}</blockquote>;
          case 'list': {
            const Tag = b.ordered ? 'ol' : 'ul';
            return (
              <Tag key={key} className={`space-y-1 ${b.items.some((x) => x.task) ? '' : b.ordered ? 'list-decimal pl-5' : 'list-disc pl-5'}`}>
                {b.items.map((it) => (
                  <li key={it.line} style={{ marginLeft: it.level * 16 }} className={it.task ? 'list-none' : ''}>
                    {it.task ? (
                      <label className="flex cursor-pointer items-start gap-2">
                        <input
                          type="checkbox"
                          checked={it.checked}
                          onChange={() => onToggleTask?.(it.line)}
                          disabled={!onToggleTask}
                          aria-label={taskLabel ? `${taskLabel}: ${it.text}` : it.text}
                          className="mt-1 h-4 w-4 shrink-0 rounded accent-brand"
                        />
                        <span className={it.checked ? 'text-muted line-through' : ''}>{renderInline(it.text, `${key}-${it.line}`)}</span>
                      </label>
                    ) : (
                      <Fragment>{renderInline(it.text, `${key}-${it.line}`)}</Fragment>
                    )}
                  </li>
                ))}
              </Tag>
            );
          }
          default:
            return (
              <p key={key} className="whitespace-pre-line">{renderInline(b.text, key)}</p>
            );
        }
      })}
    </div>
  );
}
