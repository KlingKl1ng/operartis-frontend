const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');

const root = path.join(__dirname, '..');
const GUIDE = process.env.API_GUIDE || path.join(root, '../backend/forecasting/INSTRUCTION_API.md');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

function markdown() {
    const sandbox = { self: {} };
    vm.runInNewContext(read('operartis-markdown.js'), sandbox);
    return sandbox.self.OperartisMarkdown;
}

const guideTest = fs.existsSync(GUIDE) ? test : test.skip;

guideTest('the guide becomes one section per chapter, numbered as in the guide, with an overview first', () => {
    const files = new Set();
    const docs = markdown().convert(fs.readFileSync(GUIDE, 'utf8'), { idPrefix: 'api-doc-', files });
    assert.equal(docs.sections[0].id, 'api-doc-overview');
    const numbered = docs.sections.filter((section) => section.number);
    assert.deepEqual(numbered.map((section) => Number(section.number)), numbered.map((_, i) => i + 1));
    const ids = new Set();
    for (const section of docs.sections) {
        assert.ok(section.html.trim(), `${section.id} is empty`);
        assert.ok(!ids.has(section.id), `${section.id} twice`);
        assert.ok(section.id.startsWith('api-doc-'), `${section.id} could clash with the dashboard's ids`);
        ids.add(section.id);
    }
    const html = docs.sections.map((section) => section.html).join('\n');
    const prose = html.replace(/<pre>[\s\S]*?<\/pre>/g, '');
    assert.doesNotMatch(prose, /\*\*|\]\(|^#{1,4} /m);
    assert.doesNotMatch(html, /<script/i);
    // The guide points to the dashboard and the public changelog; its files are the backend's sample files
    assert.match(docs.sections[0].html, /href="\.\/dashboard#api\?module=forecaster"/);
    assert.match(docs.sections[0].html, /href="\.\/changelog#api"/);
    assert.deepEqual([...files].sort(), ['Template-Vertical-Drivers.xlsx', 'sample_input.csv', 'sample_input.json']);
    for (const href of [...html.matchAll(/href="(\.\/[^"#]+)/g)].map((m) => m[1])) {
        const file = href.replace(/^\.\//, '');
        assert.ok(fs.existsSync(path.join(root, file)) || fs.existsSync(path.join(root, `${file}.html`)), `${href} does not exist in the site`);
    }
});

guideTest('internal details stay out of the customer guide', () => {
    const guide = fs.readFileSync(GUIDE, 'utf8');
    assert.doesNotMatch(guide, /api-staging|libgomp|compatibility notes/i);
});

test('the converter escapes text and reads tables, lists, code and links', () => {
    const doc = markdown().convert([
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
        'See [the site](https://operartis.io/changelog#api), [elsewhere](https://example.com),',
        '[below](#sub-heading) and [a sample](templates/data.csv).',
    ].join('\n'), { idPrefix: 'p-', copyLabel: 'Kopieren' });
    assert.equal(doc.title, 'Title');
    assert.equal(doc.sections.length, 2);
    const [overview, second] = doc.sections;
    assert.equal(overview.id, 'p-overview');
    assert.equal(overview.html, '<p>Intro with &lt;b&gt;tags&lt;/b&gt; &amp; <strong>bold that wraps</strong> and <em>italic</em> and <code>a|b</code>.<br>Second line.</p>');
    assert.equal(second.number, '2');
    assert.equal(second.id, 'p-second-part');
    assert.equal(second.titleHtml, 'Second <code>part</code>');
    assert.match(second.html, /<td><code>x\|y<\/code><\/td><td class="num">3<\/td>/);
    assert.match(second.html, /<ul><li>one continued<\/li><li>two<\/li><\/ul>/);
    assert.match(second.html, /<ol start="3"><li>three<\/li><li>four<\/li><\/ol>/);
    assert.match(second.html, /<span class="doc-code-lang">json<\/span><button type="button" class="doc-code-copy" data-copy>Kopieren<\/button>[\s\S]*<pre><code>\{&quot;a&quot;: &quot;&lt;b&gt;&quot;\}<\/code><\/pre>/);
    assert.match(second.html, /<h3 id="p-sub-heading">Sub heading<\/h3>/);
    assert.match(second.html, /<a href="\.\/changelog#api">the site<\/a>/);
    assert.match(second.html, /<a href="https:\/\/example\.com" target="_blank" rel="noopener noreferrer">elsewhere<\/a>/);
    assert.match(second.html, /<a href="#p-sub-heading" data-doc-anchor>below<\/a>/);
    assert.match(second.html, /<a href="#" data-api-file="data\.csv">a sample<\/a>/);
});

test('the public page is an overview of all APIs: no guide content and no sample files on the website', () => {
    const html = read('api-docs.html');
    assert.doesNotMatch(html, /api-docs-content\.js|assets\/api\//);
    assert.equal(fs.existsSync(path.join(root, 'api-docs-content.js')), false);
    assert.equal(fs.existsSync(path.join(root, 'assets/api')), false);
    for (const file of ['changelog-data.js', 'operartis-api-catalog.js']) {
        const version = createHash('sha256').update(read(file)).digest('hex').slice(0, 8);
        assert.ok(html.includes(`<script defer src="./${file}?v=${version}"></script>`), `${file} was changed: run "pnpm build:website"`);
    }
    const sandbox = { window: {} };
    vm.runInNewContext(read('operartis-api-catalog.js'), sandbox);
    for (const { id, basePath, name } of sandbox.window.OPERARTIS_API_CATALOG.apis) {
        for (const part of [name.en, basePath, `./dashboard#api?module=${id}`]) assert.ok(html.includes(part), `${id}: ${part}`);
    }
    assert.match(html, /<link rel="canonical" href="https:\/\/operartis\.io\/api-docs">/);
    assert.match(html, /href="\.\/changelog#api"/);
    // The guide is for signed-in customers: none of its fields or addresses beyond the first request
    assert.doesNotMatch(html, /selected_models|train_horizon|forecast_steps|\/results|\/export|value_domain/);
    const scripts = [...html.matchAll(/src="\/(website\/assets\/[^"]+\.js)"/g)].map((match) => read(match[1]));
    assert.ok(scripts.length);
    for (const script of scripts) assert.doesNotMatch(script, /selected_models|train_horizon|forecast_steps|value_domain/);
});

test('the dashboard has one API section that loads each guide from the backend', () => {
    const html = read('dashboard.html');
    assert.match(html, /<script src="\.\/operartis-markdown\.js\?v=[^"]+"><\/script>/);
    assert.match(html, /<script src="\.\/changelog-data\.js\?v=[^"]+"><\/script>/);
    assert.match(html, /data-section="api"/);
    assert.match(html, /<section id="section-api" class="section">/);
    assert.match(html, /<script src="\.\/operartis-api-catalog\.js\?v=[^"]+"><\/script>/);
    assert.ok(html.includes('<div id="api-picker"'));
    assert.ok(html.includes('const apiGuideUrl = id => `/auth/api-docs/${encodeURIComponent(id)}/guide`;'));
    assert.ok(html.includes('`/auth/api-docs/${encodeURIComponent(id)}/files/${encodeURIComponent(name)}`'));
    assert.ok(html.includes('guide.data = await api(apiGuideUrl(entry.id));'));
    assert.doesNotMatch(html, /<span>Forecast API<\/span>/);
    // In-guide links must not change the dashboard's address, which picks the section
    assert.ok(html.includes("const anchor = event.target.closest('a[data-doc-anchor]');"));

    let language = 'en';
    const context = { window: { getOperartisLang: () => language } };
    vm.runInNewContext(read('operartis-dashboard-i18n.js'), context);
    const i18n = context.window.OperartisDashboardI18n;
    const used = [...html.matchAll(/sections\.api\.([a-z_]+)/g)].map((m) => m[1]).filter((key) => !key.endsWith('_'));
    assert.ok(used.length > 20);
    for (language of ['en', 'vi', 'de']) {
        assert.notEqual(i18n.t('nav.api'), 'nav.api');
        for (const key of new Set([...used, 'title', 'subtitle', 'eyebrow', 'h1', 'sub', 'type_added', 'type_changed', 'type_deprecated', 'type_removed'])) {
            assert.notEqual(i18n.t(`sections.api.${key}`), `sections.api.${key}`, `${language}: sections.api.${key}`);
        }
    }
});

test('the API view of the changelog links to the documentation, and the sitemap lists it', () => {
    assert.match(read('changelog.html'), /<a href="\.\/api-docs"/);
    assert.match(read('sitemap.xml'), /<loc>https:\/\/operartis\.io\/api-docs<\/loc>/);
});

test('every API in the catalog is complete, has a changelog area and a guide in the backend', () => {
    const sandbox = { window: {} };
    vm.runInNewContext(read('operartis-api-catalog.js'), sandbox);
    vm.runInNewContext(read('changelog-data.js'), sandbox);
    const { host, apis } = sandbox.window.OPERARTIS_API_CATALOG;
    const modules = sandbox.window.OPERARTIS_CHANGELOG.MODULES;
    assert.equal(host, 'https://api.operartis.io');
    assert.ok(apis.length >= 1);
    const backendFile = path.join(root, '../backend/api_docs.py');
    const backend = fs.existsSync(backendFile) ? fs.readFileSync(backendFile, 'utf8') : null;
    const ids = new Set();
    for (const item of apis) {
        assert.ok(/^[a-z]+$/.test(item.id) && !ids.has(item.id), item.id);
        ids.add(item.id);
        assert.ok(modules[item.area], `${item.id}: area ${item.area} is not a changelog module`);
        assert.match(item.version, /^v\d+$/);
        assert.match(item.basePath, new RegExp(`^/api/${item.version}/`));
        for (const lang of ['en', 'vi', 'de']) {
            assert.ok(item.name[lang] && item.summary[lang], `${item.id} ${lang}`);
            assert.ok(Array.isArray(item.features[lang]) && item.features[lang].length, `${item.id} features ${lang}`);
            for (const [file, text] of Object.entries(item.files)) assert.ok(text[lang], `${item.id} ${file} ${lang}`);
        }
        assert.ok(item.files['openapi.json'], `${item.id}: openapi.json has no description`);
        if (backend) {
            assert.ok(backend.includes(`"${item.id}": ApiGuide(`), `${item.id} has no guide in backend/api_docs.py`);
            assert.ok(backend.includes(`path_prefix="${item.basePath}/"`), `${item.id}: base path differs from the backend`);
        }
    }
});
