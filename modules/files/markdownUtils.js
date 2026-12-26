// Форматирование Markdown в textarea: возвращает новое значение и выделение.

function lineRange(value, start, end) {
  const from = value.lastIndexOf('\n', start - 1) + 1;
  let to = value.indexOf('\n', end);
  if (to === -1) to = value.length;
  return [from, to];
}

export function applyFormat(kind, value, start, end, placeholder = '') {
  const selected = value.slice(start, end);

  if (kind === 'bold' || kind === 'italic') {
    const mark = kind === 'bold' ? '**' : '*';
    const inner = selected || placeholder;
    const next = value.slice(0, start) + mark + inner + mark + value.slice(end);
    return { value: next, start: start + mark.length, end: start + mark.length + inner.length };
  }

  if (kind === 'code') {
    const [from, to] = lineRange(value, start, end);
    const block = value.slice(from, to) || placeholder;
    const wrapped = `\`\`\`\n${block}\n\`\`\``;
    return { value: value.slice(0, from) + wrapped + value.slice(to), start: from + 4, end: from + 4 + block.length };
  }

  const prefixes = { heading: '# ', list: '- ', checklist: '- [ ] ', quote: '> ' };
  const prefix = prefixes[kind];
  if (!prefix) return { value, start, end };
  const [from, to] = lineRange(value, start, end);
  const lines = (value.slice(from, to) || placeholder).split('\n');
  const allPrefixed = lines.every((l) => l.startsWith(prefix));
  const mapped = lines.map((l) => (allPrefixed ? l.slice(prefix.length) : prefix + l)).join('\n');
  return { value: value.slice(0, from) + mapped + value.slice(to), start: from, end: from + mapped.length };
}

// Переключает чекбокс на указанной строке («- [ ]» ↔ «- [x]»).
export function toggleTaskLine(source, lineIndex) {
  const lines = source.split('\n');
  const line = lines[lineIndex];
  if (line === undefined) return source;
  lines[lineIndex] = /\[( )\]/.test(line) ? line.replace('[ ]', '[x]') : line.replace(/\[[xX]\]/, '[ ]');
  return lines.join('\n');
}

// Короткий текст для списка заметок без служебных символов Markdown.
export function plainSnippet(body, max = 90) {
  return body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`~\-\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}
