const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, '..');
const builder = () => import(pathToFileURL(path.join(root, 'build-api-docs.mjs')).href);

function loadDocs() {
    const sandbox = { window: {} };
    vm.runInNewContext(fs.readFileSync(path.join(root, 'api-docs-content.js'), 'utf8'), sandbox);
    return sandbox.window.OPERARTIS_API_DOCS;
}

// If this fails, backend/forecasting/INSTRUCTION_API.md was changed without rebuilding: run `node build-api-docs.mjs`.
test('the API documentation page matches the customer guide in the backend', () => {
    const result = spawnSync(process.execPath, [path.join(root, 'build-api-docs.mjs'), '--check'], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr || result.stdout);
});

test('the guide becomes one section per chapter, numbered as in the guide, with an overview first', () => {
    const docs = loadDocs();
    assert.equal(docs.sections[0].id, 'overview');
    const numbered = docs.sections.filter((section) => section.number);
    assert.deepEqual(numbered.map((section) => Number(section.number)), numbered.map((_, i) => i + 1));
    const ids = new Set();
    for (const section of docs.sections) {
        assert.ok(section.html.trim(), `${section.id} is empty`);
        assert.ok(!ids.has(section.id), `${section.id} twice`);
        ids.add(section.id);
    }
    const html = docs.sections.map((section) => section.html).join('\n');
    // No markdown left over outside code blocks
    const prose = html.replace(/<pre>[\s\S]*?<\/pre>/g, '');
    assert.doesNotMatch(prose, /\*\*|\]\(|^#{1,4} /m);
    assert.doesNotMatch(html, /<script/i);
});

test('the compatibility notes left the guide for the changelog', () => {
    const docs = loadDocs();
    const titles = docs.sections.map((section) => section.title).join(' | ');
    assert.doesNotMatch(titles, /compatibility notes|Vertical CSV and Excel uploads/i);
    assert.match(docs.sections[0].html, /href="\.\/changelog#api"/);
});

test('every link of the guide leads somewhere on the site', () => {
    const html = loadDocs().sections.map((section) => section.html).join('\n');
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(hrefs.length);
    for (const href of hrefs) {
        if (/^https?:\/\//.test(href) || href.startsWith('#')) continue;
        const file = href.replace(/^\.\//, '').replace(/#.*$/, '');
        const exists = fs.existsSync(path.join(root, file)) || fs.existsSync(path.join(root, `${file}.html`));
        assert.ok(exists, `${href} does not exist in the site`);
    }
});

test('the converter escapes text and reads tables, lists, code and links', async () => {
    const { convert } = await builder();
    const doc = convert([
        '# Title',
        'Intro with <b>tags</b> & **bold that',
        'wraps** and *italic* and `a|b`.  ',
        'Second line.',
        '',
        '## 2. Second `part`',
        '',
        '| Code | Count |',
        '| --- | ---: |',
        '| `x|y` | 3 |',
        '',
        '- one',
        '  continued',
        '- two',
        '',
        '3. three',
        '4. four',
        '',
        '```json',
        '{"a": "<b>"}',
        '```',
        '',
        '### Sub heading',
        'See [the site](https://operartis.io/changelog#api) and [elsewhere](https://example.com).',
    ].join('\n'));
    assert.equal(doc.title, 'Title');
    assert.equal(doc.sections.length, 2);
    const [overview, second] = doc.sections;
    assert.equal(overview.html, '<p>Intro with &lt;b&gt;tags&lt;/b&gt; &amp; <strong>bold that wraps</strong> and <em>italic</em> and <code>a|b</code>.<br>Second line.</p>');
    assert.equal(second.number, '2');
    assert.equal(second.id, 'second-part');
    assert.equal(second.titleHtml, 'Second <code>part</code>');
    assert.match(second.html, /<td><code>x\|y<\/code><\/td><td class="num">3<\/td>/);
    assert.match(second.html, /<ul><li>one continued<\/li><li>two<\/li><\/ul>/);
    assert.match(second.html, /<ol start="3"><li>three<\/li><li>four<\/li><\/ol>/);
    assert.match(second.html, /<span class="doc-code-lang">json<\/span>[\s\S]*<pre><code>\{&quot;a&quot;: &quot;&lt;b&gt;&quot;\}<\/code><\/pre>/);
    assert.match(second.html, /<h3 id="sub-heading">Sub heading<\/h3>/);
    assert.match(second.html, /<a href="\.\/changelog#api">the site<\/a>/);
    assert.match(second.html, /<a href="https:\/\/example\.com" target="_blank" rel="noopener noreferrer">elsewhere<\/a>/);
});

test('a link to a file that is not next to the guide stops the build', async () => {
    const { convert } = await builder();
    assert.throws(() => convert('See [this](missing-file.csv).', { guideDir: root, files: new Map() }), /missing-file\.csv/);
});

test('the page reads its content and the changelog, offers the sample files, and is labelled in three languages', () => {
    const html = fs.readFileSync(path.join(root, 'api-docs.html'), 'utf8');
    assert.match(html, /<script src="\.\/api-docs-content\.js\?v=[^"]+"><\/script>/);
    assert.match(html, /<script src="\.\/changelog-data\.js\?v=[^"]+"><\/script>/);
    assert.match(html, /<link rel="canonical" href="https:\/\/operartis\.io\/api-docs">/);
    assert.doesNotMatch(html, /name="robots" content="noindex"/);
    for (const file of ['assets/api/sample_input.json', 'assets/api/sample_input.csv', 'assets/templates/Template-Vertical-Drivers.xlsx']) {
        assert.ok(html.includes(`'./${file}'`), `${file} is not offered`);
        assert.ok(fs.existsSync(path.join(root, file)), `${file} is missing`);
    }
    const copy = html.slice(html.indexOf('const API_DOCS_COPY = {'), html.indexOf('const API_DOCS = window.OPERARTIS_API_DOCS'));
    for (const key of ['headline', 'lead', 'toc', 'overview', 'samples_title', 'copy', 'copied', 'last_change_label']) {
        assert.equal(copy.split(`${key}: `).length - 1, 3, `${key} is not in all three languages`);
    }
});

test('the changelog API tab links to the documentation, and the sitemap lists it', () => {
    assert.match(fs.readFileSync(path.join(root, 'changelog.html'), 'utf8'), /<a href="\.\/api-docs"/);
    assert.match(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8'), /<loc>https:\/\/operartis\.io\/api-docs<\/loc>/);
});
