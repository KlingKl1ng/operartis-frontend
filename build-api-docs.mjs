#!/usr/bin/env node
// Builds the API documentation page's content from the customer guide in the backend.
//
// backend/forecasting/INSTRUCTION_API.md is the only text to edit. This script turns it into
// api-docs-content.js (read by api-docs.html) and copies the sample files it links to into assets/api/.
//
//   node build-api-docs.mjs           write api-docs-content.js and the sample files (run after every change to the guide)
//   node build-api-docs.mjs --check   exit 1 if they are out of date (used by the tests); skipped without the backend folder
//
// The guide may use: # to #### headings, paragraphs, **bold**, *italic*, `code`, [links](target), - and 1. lists
// (continuation lines indented), pipe tables, fenced code blocks and ---. Anything else is shown as text.
// Links may point to a sample file next to the guide, to #anchors, or to https:// pages; https://operartis.io/
// links become relative, so the staging site links to staging.

import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { resolve, join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)));
const GUIDE = process.env.API_GUIDE || resolve(root, '../backend/forecasting/INSTRUCTION_API.md');
const OUTPUT = join(root, 'api-docs-content.js');
const SAMPLE_DIR = 'assets/api';

const escapeHtml = (text) => String(text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const slugify = (text) => String(text)
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/^\d+\.\s*/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'section';

// Where a link of the guide leads on the website; files are collected so they can be copied
function linkTarget(target, guideDir, files) {
    if (target.startsWith('#')) return { href: target };
    if (/^https:\/\/operartis\.io\//.test(target)) return { href: `./${target.slice('https://operartis.io/'.length)}` };
    if (/^https?:\/\//.test(target)) return { href: target, external: true };
    const source = resolve(guideDir, target);
    if (!existsSync(source)) throw new Error(`build-api-docs: the guide links to ${target}, which does not exist next to it`);
    // A template the site already serves (assets/templates) is linked there when it is the same file
    const shared = join(root, 'assets/templates', basename(target));
    if (existsSync(shared) && readFileSync(shared).equals(readFileSync(source))) {
        return { href: `./assets/templates/${basename(target)}`, download: true };
    }
    files.set(basename(target), source);
    return { href: `./${SAMPLE_DIR}/${basename(target)}`, download: true };
}

function emphasis(text) {
    return text
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[^*\w])\*([^*\s](?:[^*]*[^*\s])?)\*(?![*\w])/g, '$1<em>$2</em>');
}

// Inline markdown: code spans and links are found first, the text between them gets bold and italic
export function inline(text, ctx = { guideDir: root, files: new Map() }) {
    const pattern = /`([^`]+)`|\[((?:`[^`]*`|[^\]`])+)\]\(([^)\s]+)\)/g;
    let out = '';
    let last = 0;
    let match;
    while ((match = pattern.exec(text))) {
        out += emphasis(escapeHtml(text.slice(last, match.index)));
        if (match[1] !== undefined) {
            out += `<code>${escapeHtml(match[1])}</code>`;
        } else {
            const link = linkTarget(match[3], ctx.guideDir, ctx.files);
            const attrs = [`href="${escapeHtml(link.href)}"`];
            if (link.external) attrs.push('target="_blank"', 'rel="noopener noreferrer"');
            if (link.download) attrs.push('download');
            out += `<a ${attrs.join(' ')}>${inline(match[2], ctx)}</a>`;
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

// Block markdown to HTML. Returns the sections the page shows: one per ## heading, the text before
// the first one as an Overview.
export function convert(markdown, ctx = { guideDir: root, files: new Map() }) {
    const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
    const sections = [];
    const usedIds = new Set();
    let title = '';
    let current = { id: 'overview', number: '', title: 'Overview', titleHtml: 'Overview', html: [] };
    const uniqueId = (text) => {
        const base = slugify(text);
        let id = base;
        for (let n = 2; usedIds.has(id); n += 1) id = `${base}-${n}`;
        usedIds.add(id);
        return id;
    };
    usedIds.add('overview');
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
                + '<button type="button" class="doc-code-copy" data-copy>Copy</button></div>'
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
                if (current.html.length || current.id !== 'overview') sections.push(current);
                const number = (text.match(/^(\d+)\.\s+/) || [])[1] || '';
                const plain = text.replace(/^\d+\.\s+/, '');
                current = { id: uniqueId(text), number, title: plain.replace(/`/g, ''), titleHtml: inline(plain, ctx), html: [] };
                continue;
            }
            push(`<h${level} id="${uniqueId(text)}">${inline(text, ctx)}</h${level}>`);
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
                + header.map((c, k) => `<th${align[k] || ''}>${inline(c, ctx)}</th>`).join('')
                + '</tr></thead><tbody>'
                + rows.map((r) => `<tr>${header.map((_, k) => `<td${align[k] || ''}>${inline(r[k] || '', ctx)}</td>`).join('')}</tr>`).join('')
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
            push(`<${tag}${startAttr}>${items.map((parts) => `<li>${inline(parts.join(' '), ctx)}</li>`).join('')}</${tag}>`);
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
        push(`<p>${inline(joined, ctx).replace(/\u0000/g, '<br>')}</p>`);
    }
    sections.push(current);
    return { title, sections: sections.map((s) => ({ ...s, html: s.html.join('\n') })) };
}

export function build() {
    const markdown = readFileSync(GUIDE, 'utf8');
    const files = new Map();
    const doc = convert(markdown, { guideDir: dirname(GUIDE), files });
    const content = '// GENERATED from backend/forecasting/INSTRUCTION_API.md by build-api-docs.mjs. Do not edit:\n'
        + '// change the guide, then run "node build-api-docs.mjs".\n'
        + `window.OPERARTIS_API_DOCS = ${JSON.stringify(doc, null, 1)};\n`;
    return { content, files };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
    const check = process.argv.includes('--check');
    if (!existsSync(GUIDE)) {
        if (check) { console.log(`build-api-docs: ${GUIDE} not found, check skipped`); process.exit(0); }
        console.error(`build-api-docs: ${GUIDE} not found`);
        process.exit(1);
    }
    const { content, files } = build();
    const stale = [];
    if (!existsSync(OUTPUT) || readFileSync(OUTPUT, 'utf8') !== content) stale.push('api-docs-content.js');
    for (const [name, source] of files) {
        const target = join(root, SAMPLE_DIR, name);
        if (!existsSync(target) || !readFileSync(target).equals(readFileSync(source))) stale.push(`${SAMPLE_DIR}/${name}`);
    }
    if (check) {
        if (stale.length) {
            console.error(`build-api-docs: out of date: ${stale.join(', ')}. Run "node build-api-docs.mjs".`);
            process.exit(1);
        }
        process.exit(0);
    }
    writeFileSync(OUTPUT, content);
    mkdirSync(join(root, SAMPLE_DIR), { recursive: true });
    for (const [name, source] of files) copyFileSync(source, join(root, SAMPLE_DIR, name));
    console.log(`api-docs-content.js written${files.size ? `; copied ${[...files.keys()].join(', ')}` : ''}`);
}
