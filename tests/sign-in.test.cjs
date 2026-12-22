// Signing in looks the same everywhere because all pages share three files: operartis-access-shell.css (the look),
// operartis-auth-ui.js (the form) and operartis-access-gate.js (the screen in front of a tool).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const tools = ['forecaster', 'mlforecaster', 'abcxyz', 'vrp', 'inventory', 'container', 'workforce', 'surgery'];
const LANGS = ['en', 'vi', 'de'];

test('every page asks for the same version of the shared files', () => {
    const pages = [...fs.readdirSync(root).filter(name => name.endsWith('.html') && !/^(design|home-draft)/.test(name)),
        ...tools.map(name => `${name}/index.html`), ...tools.map(name => `${name}-app/index.html`), 'operartis-auth-ui.js', 'operartis-access-gate.js']
        .filter(name => fs.existsSync(path.join(root, name)));
    const versions = {};
    for (const name of pages) {
        for (const [, file, version] of read(name).matchAll(/(operartis-(?:access-shell\.css|auth-ui\.js|access-gate\.js))\?v=([\w-]+)/g)) {
            ((versions[file] ??= {})[version] ??= []).push(name);
        }
    }
    assert.deepEqual(Object.keys(versions).sort(), ['operartis-access-gate.js', 'operartis-access-shell.css', 'operartis-auth-ui.js']);
    for (const [file, found] of Object.entries(versions)) assert.equal(Object.keys(found).length, 1, `${file}: ${JSON.stringify(found)}`);
});

test('the look stays inside the sign-in screens: the tools load the same file', () => {
    const css = read('operartis-access-shell.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^;]+;/, '').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})+\s*\}/g, '');
    const selectors = [...css.matchAll(/([^{}]+)\{/g)].map(match => match[1].trim()).filter(text => !text.startsWith('@media')).flatMap(text => text.split(','));
    assert.ok(selectors.length > 60);
    for (const selector of selectors) assert.match(selector.trim(), /^(?:html\.dark )?\.(?:operartis-|op-auth-)/, selector);
});

test('every tool has its drawing and its name in three languages', () => {
    const gate = read('operartis-access-gate.js');
    const names = vm.runInNewContext(`(${gate.match(/MODULE_SUBTITLES = (\{[\s\S]*?\n    \});/)[1]})`);
    assert.deepEqual(Object.keys(names).sort(), [...tools].sort());
    for (const tool of tools) {
        assert.ok(read('operartis-access-shell.css').includes(`[data-tool="${tool}"] .access-art`), tool);
        for (const lang of LANGS) assert.ok(names[tool][lang], `${tool} ${lang}`);
    }
});

test('the pages for errors work wherever they are shown', () => {
    // nginx shows 404.html under the address that was asked for, such as /blog/2024/old.
    const lost = read('404.html');
    assert.ok(lost.indexOf('<base href="/">') > 0 && lost.indexOf('<base href="/">') < lost.search(/<(?:link|script|a) /));

    // When the server fails, other files may not arrive.
    const broken = read('50x.html');
    assert.doesNotMatch(broken, /(?:src|href)="(?!https:\/\/fonts\.googleapis\.com|mailto:)/);
    const texts = vm.runInNewContext(`(${broken.match(/TEXTS = (\{[\s\S]*?\n  \});/)[1]})`);
    const keys = ['title', ...[...broken.matchAll(/data-t="(\w+)"/g)].map(match => match[1])].sort();
    for (const lang of LANGS) assert.deepEqual(Object.keys(texts[lang]).sort(), keys, lang);
    for (const page of [lost, broken]) assert.match(page, /<meta name="robots" content="noindex">/);
});
