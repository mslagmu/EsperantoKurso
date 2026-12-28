export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Convertit un sous-ensemble sûr de Markdown (titres, listes, tableaux, gras/italique, citations) en HTML.
 */
export function renderMarkdown(md) {
  if (!md) return '';
  const lines = String(md).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let inList = false;
  let inTable = false;
  let tableHeaderDone = false;

  const closeList = () => {
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
  };
  const closeTable = () => {
    if (inTable) {
      out.push('</tbody></table></div>');
      inTable = false;
      tableHeaderDone = false;
    }
  };

  const formatInline = (text) => {
    let s = escapeHtml(text);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*(.+?)\*/g, '<em>$1</em>');
    return s;
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      closeList();
      closeTable();
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      closeList();
      closeTable();
      out.push('<hr class="md-hr" />');
      continue;
    }

    // Tableaux Markdown
    if (trimmed.startsWith('|')) {
      closeList();
      if (/^\|[\s:-]+\|/.test(trimmed) && !/[a-zA-ZĉĝĥĵŝŭĈĜĤĴŜŬ0-9]/.test(trimmed)) {
        tableHeaderDone = true;
        continue;
      }
      const cells = trimmed
        .slice(1, trimmed.endsWith('|') ? -1 : undefined)
        .split('|')
        .map((c) => formatInline(c.trim()));

      if (!inTable) {
        inTable = true;
        tableHeaderDone = false;
        out.push('<div class="md-table-wrap"><table class="md-table"><thead><tr>');
        out.push(cells.map((c) => `<th>${c}</th>`).join(''));
        out.push('</tr></thead><tbody>');
      } else {
        out.push(`<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`);
      }
      continue;
    } else {
      closeTable();
    }

    // Titres H3 / H4
    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      closeList();
      const level = Math.min(hMatch[1].length + 1, 5);
      out.push(`<h${level} class="md-h">${formatInline(hMatch[2])}</h${level}>`);
      continue;
    }

    // Citations >
    if (trimmed.startsWith('>')) {
      closeList();
      const content = trimmed.replace(/^>\s*/, '');
      out.push(`<blockquote class="md-quote">${formatInline(content)}</blockquote>`);
      continue;
    }

    // Listes à puces ou numérotées
    const liMatch = trimmed.match(/^(?:[-*]|\d+\.)\s+(.+)$/);
    if (liMatch) {
      if (!inList) {
        out.push('<ul class="md-list">');
        inList = true;
      }
      out.push(`<li>${formatInline(liMatch[1])}</li>`);
      continue;
    }

    closeList();
    out.push(`<p class="md-p">${formatInline(trimmed)}</p>`);
  }

  closeList();
  closeTable();
  return out.join('\n');
}
