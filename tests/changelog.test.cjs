const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');

const root = path.join(__dirname, '..');
const LANGS = ['en', 'vi', 'de'];
/** As the build of the website writes it behind ?v= */
const versionOf = (file) => createHash('sha256').update(fs.readFileSync(path.join(root, file), 'utf8')).digest('hex').slice(0, 8);

function loadChangelog() {
    const sandbox = { window: {} };
    vm.runInNewContext(fs.readFileSync(path.join(root, 'changelog-data.js'), 'utf8'), sandbox);
    return sandbox.window.OPERARTIS_CHANGELOG;
}

function assertAllLanguages(value, where) {
    for (const lang of LANGS) {
        const text = value && value[lang];
        assert.ok(Array.isArray(text) ? text.length && text.every((t) => typeof t === 'string' && t.trim()) : typeof text === 'string' && text.trim(),
            `${where} has no ${lang} text`);
    }
}

test('every release has a date, a known module and label, and text in all three languages', () => {
    const { MODULES, PRODUCT, API } = loadChangelog();
    for (const key of Object.keys(MODULES)) assertAllLanguages(MODULES[key], `module ${key}`);
    for (const entry of PRODUCT) {
        assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/, entry.id);
        assert.ok(MODULES[entry.module], `${entry.id}: unknown module ${entry.module}`);
        assert.ok(['new', 'improved', 'fixed'].includes(entry.kind), `${entry.id}: unknown kind ${entry.kind}`);
        assertAllLanguages(entry.title, `${entry.id} title`);
        assertAllLanguages(entry.points, `${entry.id} points`);
        for (const lang of LANGS) assert.equal(entry.points[lang].length, entry.points.en.length, `${entry.id}: ${lang} has another number of points`);
    }
    for (const entry of API) {
        assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/, entry.id);
        assert.ok(MODULES[entry.area], `${entry.id}: unknown area ${entry.area}`);
        assertAllLanguages(entry.title, `${entry.id} title`);
        assert.ok(entry.changes.length, `${entry.id} lists no change`);
        entry.changes.forEach((change, i) => {
            assert.ok(['added', 'changed', 'deprecated', 'removed'].includes(change.type), `${entry.id}: unknown type ${change.type}`);
            assertAllLanguages(change.text, `${entry.id} change ${i + 1}`);
        });
    }
});

test('releases are listed newest first, with ids that are unique and usable as links', () => {
    const { PRODUCT, API } = loadChangelog();
    const ids = new Set();
    for (const list of [PRODUCT, API]) {
        list.forEach((entry, i) => {
            assert.match(entry.id, /^[a-z0-9-]+$/, entry.id);
            assert.notEqual(entry.id, 'api', 'the id "api" is the API view');
            assert.ok(!ids.has(entry.id), `${entry.id} appears twice`);
            ids.add(entry.id);
            if (i) assert.ok(list[i - 1].date >= entry.date, `${entry.id} is above an older release`);
        });
    }
});

test('code in an API text is closed: every backtick has its pair', () => {
    const { API } = loadChangelog();
    for (const entry of API) {
        for (const change of entry.changes) {
            for (const lang of LANGS) assert.equal((change.text[lang].match(/`/g) || []).length % 2, 0, `${entry.id} (${lang})`);
        }
    }
});

test('the built changelog page has every release of the data file, and loads its present version', () => {
    const html = fs.readFileSync(path.join(root, 'changelog.html'), 'utf8');
    const { PRODUCT, API } = loadChangelog();
    const listed = [...html.matchAll(/<article id="([^"]+)"/g)].map((match) => match[1]);
    // A release is missing here? Run "pnpm build:website".
    assert.deepEqual([...listed].sort(), [...PRODUCT, ...API].map(({ id }) => id).sort());
    assert.ok(html.includes(`<script defer src="./changelog-data.js?v=${versionOf('changelog-data.js')}"></script>`));
    assert.match(html, /<link rel="canonical" href="https:\/\/operartis\.io\/changelog">/);
    assert.doesNotMatch(html, /name="robots" content="noindex"/);
    // Links from the dashboard, the API guide and the older pages: #api, and #<id> for one release
    assert.ok(!html.includes('id="api"'), 'an element with the id "api" would take over the link to the API view');
});

test('the footer of every page leads to the changelog, the API documentation and the blog', () => {
    for (const page of ['index.html', 'platform.html', 'why-aps.html', 'about.html', 'contact.html', 'blog.html', 'blog-abc-xyz-analysis.html',
        'blog-inventory-optimizer.html', 'blog-ml-forecaster.html', 'blog-vehicle-routing.html', 'blog-workforce-scheduling.html',
        'blog-surgery-scheduling.html', 'blog-container-optimization.html', 'changelog.html', 'api-docs.html',
        'privacy.html', 'imprint.html', 'terms.html']) {
        const html = fs.readFileSync(path.join(root, page), 'utf8');
        const footer = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
        for (const href of ['./changelog', './api-docs', './blog', './platform', './why-aps', './about', './contact', './privacy', './imprint', './terms']) {
            assert.ok(footer.includes(`href="${href}"`), `${page}: ${href} is missing`);
        }
    }
});

test('the sitemap lists the changelog', () => {
    assert.match(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8'), /<loc>https:\/\/operartis\.io\/changelog<\/loc>/);
});
