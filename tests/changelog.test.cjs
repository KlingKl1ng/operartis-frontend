const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const LANGS = ['en', 'vi', 'de'];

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

test('the changelog page reads the data file and every view label exists in all three languages', () => {
    const html = fs.readFileSync(path.join(root, 'changelog.html'), 'utf8');
    assert.match(html, /<script src="\.\/changelog-data\.js\?v=[^"]+"><\/script>/);
    assert.match(html, /<link rel="canonical" href="https:\/\/operartis\.io\/changelog">/);
    assert.doesNotMatch(html, /name="robots" content="noindex"/);
    const copy = html.slice(html.indexOf('const CHANGELOG_COPY = {'), html.indexOf('const CHANGELOG = window.OPERARTIS_CHANGELOG'));
    const keys = ['tab_product', 'tab_api', 'filter_all', 'kind_new', 'kind_improved', 'kind_fixed',
        'type_added', 'type_changed', 'type_deprecated', 'type_removed', 'api_intro', 'empty'];
    for (const key of keys) assert.equal(copy.split(`${key}: `).length - 1, 3, `${key} is not in all three languages`);
});

test('every site page has the Resources footer column with the changelog links, and Blog left Company', () => {
    const pages = ['index.html', 'why-aps.html', 'platform.html', 'about.html', 'blog.html', 'contact.html', 'privacy.html',
        'terms.html', 'imprint.html', 'changelog.html', 'api-docs.html', 'blog-abc-xyz-analysis.html', 'blog-inventory-optimizer.html',
        'blog-ml-forecaster.html', 'blog-vehicle-routing.html', 'blog-workforce-scheduling.html', 'blog-surgery-scheduling.html', 'blog-container-optimization.html'];
    for (const page of pages) {
        const html = fs.readFileSync(path.join(root, page), 'utf8');
        const footer = html.slice(html.indexOf('const SiteFooter = '));
        assert.match(footer, /const resourceLinks = \[\n\s+\{ href: '\.\/changelog', label: ui\.footer_changelog \},\n\s+\{ href: '\.\/changelog#api', label: ui\.footer_api_changelog \},\n\s+\{ href: '\.\/api-docs', label: ui\.footer_api_docs \},\n\s+\{ href: '\.\/blog', label: ui\.nav_blog \},/, page);
        const company = footer.slice(footer.indexOf('const companyLinks = ['), footer.indexOf('const resourceLinks = ['));
        assert.doesNotMatch(company, /nav_blog/, `${page}: Blog is still under Company`);
        assert.equal(footer.split('{resourceLinks.map(').length - 1, 2, `${page}: the column is missing on phones or wide screens`);
        assert.match(footer, /lg:grid-cols-\[minmax\(0,1\.6fr\)_repeat\(5,minmax\(0,1fr\)\)\]/, page);
        for (const key of ['footer_resources', 'footer_changelog', 'footer_api_changelog', 'footer_api_docs']) {
            assert.equal(html.split(`${key}: `).length - 1, 3, `${page}: ${key} is not in all three languages`);
        }
    }
});

test('the sitemap lists the changelog', () => {
    assert.match(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8'), /<loc>https:\/\/operartis\.io\/changelog<\/loc>/);
});
