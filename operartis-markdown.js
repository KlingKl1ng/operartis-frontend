// Turns the Forecast API guide (backend/forecasting/INSTRUCTION_API.md) into HTML sections.
//
// The dashboard's API section fetches the guide after sign-in and renders it with this file, so the
// guide itself is never a public file on the website. The converter carries no guide content.
//
// Supported: # to #### headings, paragraphs, **bold**, *italic*, `code`, [links](target), - and 1. lists
// (continuation lines indented), pipe tables, fenced code blocks and ---. Anything else is shown as text.
// Links: #anchors stay in the guide, https://operartis.io/ links become relative (staging links to
// staging), other https:// links open in a new tab, and any other target is a sample file the dashboard
// downloads through the backend (data-api-file).
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.OperartisMarkdown = api;
})(typeof self !== 'undefined' ? self : this, function () {
    const escapeHtml = (text) => String(text)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const slugify = (text) => String(text)
        .toLowerCase()
        .replace(/`/g, '')
        .replace(/^\d+\.\s*/, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'section';

    function linkTarget(target, opts) {
        if (target.startsWith('#')) return { href: `#${opts.idPrefix}${target.slice(1)}`, anchor: true };
        if (/^https:\/\/operartis\.io\//.test(target)) return { href: `./${target.slice('https://operartis.io/'.length)}` };
        if (/^https?:\/\//.test(target)) return { href: target, external: true };
        const file = target.split('/').pop();
        if (opts.files) opts.files.add(file);
        return { href: '#', file };
    }

    function emphasis(text) {
        return text
            .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
            .replace(/(^|[^*\w])\*([^*\s](?:[^*]*[^*\s])?)\*(?![*\w])/g, '$1<em>$2</em>');
    }

    // Inline markdown: code spans and links are found first, the text between them gets bold and italic
    function inline(text, opts) {
        opts = withDefaults(opts);
        const pattern = /`([^`]+)`|\[((?:`[^`]*`|[^\]`])+)\]\(([^)\s]+)\)/g;
        let out = '';
        let last = 0;
        let match;
        while ((match = pattern.exec(text))) {
            out += emphasis(escapeHtml(text.slice(last, match.index)));
            if (match[1] !== undefined) {
                out += `<code>${escapeHtml(match[1])}</code>`;
            } else {
                const link = linkTarget(match[3], opts);
                const attrs = [`href="${escapeHtml(link.href)}"`];
                if (link.external) attrs.push('target="_blank"', 'rel="noopener noreferrer"');
                if (link.anchor) attrs.push('data-doc-anchor');
                if (link.file) attrs.push(`data-api-file="${escapeHtml(link.file)}"`);
                out += `<a ${attrs.join(' ')}>${inline(match[2], opts)}</a>`;
            }
            last = pattern.lastIndex;
        }
        return out + emphasis(escapeHtml(text.slice(last)));
    }

    // A table row's cells; a pipe inside `code` is part of the cell
    function tableCells(line) {
        const cells = [];
        let cell = '';
        let inCode = false;
        const body = line.trim().replace(/^\|/, '').replace(/\|$/, '');
        for (const ch of body) {
            if (ch === '`') inCode = !inCode;
            if (ch === '|' && !inCode) { cells.push(cell.trim()); cell = ''; continue; }
            cell += ch;
        }
        cells.push(cell.trim());
        return cells;
    }

    const LIST_ITEM = /^([-*]|\d+\.)\s+(.*)$/;
    const isTableSeparator = (line) => /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line || '');

    function withDefaults(opts) {
        return { idPrefix: '', copyLabel: 'Copy', ...(opts || {}) };
    }

    // Block markdown to HTML. Returns the sections to show: one per ## heading, the text before the
    // first one as an Overview. Ids get opts.idPrefix so they cannot clash with the page's own ids.
    function convert(markdown, opts) {
        opts = withDefaults(opts);
        const lines = String(markdown).replace(/\r\n?/g, '\n').split('\n');
        const sections = [];
        const usedIds = new Set(['overview']);
        let title = '';
        let current = { id: `${opts.idPrefix}overview`, number: '', title: 'Overview', titleHtml: 'Overview', html: [] };
        const uniqueId = (text) => {
            const base = slugify(text);
            let id = base;
            for (let n = 2; usedIds.has(id); n += 1) id = `${base}-${n}`;
            usedIds.add(id);
            return `${opts.idPrefix}${id}`;
        };
        const push = (html) => current.html.push(html);

        let i = 0;
        while (i < lines.length) {
            const line = lines[i];
            if (!line.trim()) { i += 1; continue; }

            const fence = line.match(/^```\s*([\w-]*)\s*$/);
            if (fence) {
                const code = [];
                i += 1;
                while (i < lines.length && !/^```\s*$/.test(lines[i])) { code.push(lines[i]); i += 1; }
                i += 1;
                const lang = fence[1] || 'text';
                push(`<div class="doc-code"><div class="doc-code-bar"><span class="doc-code-lang">${escapeHtml(lang)}</span>`
                    + `<button type="button" class="doc-code-copy" data-copy>${escapeHtml(opts.copyLabel)}</button></div>`
                    + `<pre><code>${escapeHtml(code.join('\n'))}</code></pre></div>`);
                continue;
            }

            const heading = line.match(/^(#{1,4})\s+(.*?)\s*#*\s*$/);
            if (heading) {
                const level = heading[1].length;
                const text = heading[2];
                i += 1;
                if (level === 1) { title = text; continue; }
                if (level === 2) {
                    if (current.html.length || current.id !== `${opts.idPrefix}overview`) sections.push(current);
                    const number = (text.match(/^(\d+)\.\s+/) || [])[1] || '';
                    const plain = text.replace(/^\d+\.\s+/, '');
                    current = { id: uniqueId(text), number, title: plain.replace(/`/g, ''), titleHtml: inline(plain, opts), html: [] };
                    continue;
                }
                push(`<h${level} id="${uniqueId(text)}">${inline(text, opts)}</h${level}>`);
                continue;
            }

            if (/^---+\s*$/.test(line)) {
                // A rule just before a ## heading only separates sections, which the page already does
                let next = i + 1;
                while (next < lines.length && !lines[next].trim()) next += 1;
                if (!/^##\s/.test(lines[next] || '') && current.html.length) push('<hr>');
                i += 1;
                continue;
            }

            if (line.trim().startsWith('|') && isTableSeparator(lines[i + 1])) {
                const header = tableCells(line);
                const align = tableCells(lines[i + 1]).map((c) => (c.endsWith(':') ? ' class="num"' : ''));
                i += 2;
                const rows = [];
                while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(tableCells(lines[i])); i += 1; }
                push('<div class="doc-table"><table><thead><tr>'
                    + header.map((c, k) => `<th${align[k] || ''}>${inline(c, opts)}</th>`).join('')
                    + '</tr></thead><tbody>'
                    + rows.map((r) => `<tr>${header.map((_, k) => `<td${align[k] || ''}>${inline(r[k] || '', opts)}</td>`).join('')}</tr>`).join('')
                    + '</tbody></table></div>');
                continue;
            }

            const item = line.match(LIST_ITEM);
            if (item) {
                const ordered = /\d/.test(item[1]);
                const start = ordered ? parseInt(item[1], 10) : 1;
                const items = [];
                while (i < lines.length) {
                    const m = lines[i].match(LIST_ITEM);
                    if (m && /\d/.test(m[1]) === ordered) { items.push([m[2]]); i += 1; continue; }
                    if (items.length && /^\s{2,}\S/.test(lines[i])) { items[items.length - 1].push(lines[i].trim()); i += 1; continue; }
                    break;
                }
                const tag = ordered ? 'ol' : 'ul';
                const startAttr = ordered && start !== 1 ? ` start="${start}"` : '';
                push(`<${tag}${startAttr}>${items.map((parts) => `<li>${inline(parts.join(' '), opts)}</li>`).join('')}</${tag}>`);
                continue;
            }

            const para = [];
            while (i < lines.length && lines[i].trim()
                && !/^```/.test(lines[i]) && !/^#{1,4}\s/.test(lines[i]) && !/^---+\s*$/.test(lines[i])
                && !LIST_ITEM.test(lines[i]) && !(lines[i].trim().startsWith('|') && isTableSeparator(lines[i + 1]))) {
                para.push(lines[i]);
                i += 1;
            }
            // The lines are joined first, so bold and links may wrap; two trailing spaces end a line inside the paragraph
            const joined = para.map((p, k) => p.trim() + (k < para.length - 1 ? (/ {2,}$/.test(p) ? '\u0000' : ' ') : '')).join('');
            push(`<p>${inline(joined, opts).replace(/\u0000/g, '<br>')}</p>`);
        }
        sections.push(current);
        return { title, sections: sections.map((s) => ({ ...s, html: s.html.join('\n') })) };
    }

    return { convert, inline, slugify, escapeHtml };
});
