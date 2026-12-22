// Checks the finished pages of website-app/ as visitors get them. Their translations, planner, searches and timeline are
// tested in website-app/ (pnpm test:website), and so are the problems of the blog.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const exists = name => fs.existsSync(path.join(root, name)) || fs.existsSync(path.join(root, `${name}.html`));
const articles = [...read('website-app/src/site/modules.ts').matchAll(/article: '\.\/([\w-]+)'/g)].map(match => match[1]);
const built = ['index.html', 'platform.html', 'why-aps.html', 'about.html', 'contact.html', 'blog.html', 'changelog.html', 'api-docs.html', 'privacy.html', 'imprint.html', 'terms.html', 'accept-invite.html', 'reset-password.html', '404.html', ...articles.map(name => `${name}.html`)].map(name => {
    const html = read(name);
    return { name, html, files: [...html.matchAll(/(?:src|href)="\/(website\/assets\/[^"]+)"/g)].map(match => match[1]) };
});

test('the pages are the built ones, with their scripts and styles', () => {
    for (const { name, html, files } of built) {
        assert.ok(html.includes(`GENERATED from website-app/${name}`), name);
        for (const type of ['.css', '.js']) assert.ok(files.some(file => path.extname(file) === type), `${name}: ${type}`);
    }
    // Files of an earlier build must not stay behind, or be missing from a commit.
    const used = new Set(built.flatMap(page => page.files.map(file => path.basename(file))));
    assert.deepEqual(fs.readdirSync(path.join(root, 'website/assets')).sort(), [...used].sort());
});

test('the wording keeps to the agreed rules', () => {
    const AI = /\b(?:AI|KI)\b|[Aa]rtificial intelligence|[Kk]ünstliche|[Tt]rí tuệ nhân tạo/;
    const scripts = [...new Set(built.flatMap(page => page.files))].filter(name => name.endsWith('.js')).map(name => ({ name, text: read(name) }));
    for (const { name, text } of [...built.map(page => ({ name: page.name, text: page.html.replace(/<!--[\s\S]*?-->/g, '') })), ...scripts]) {
        assert.doesNotMatch(text, /ràng buộc/i, name);
        // Only Why APS speaks about AI, where it answers whether to build a planning system with it.
        if (!name.includes('why-aps')) assert.doesNotMatch(text, AI, name);
    }
    const why = built.find(page => page.name === 'why-aps.html').html;
    assert.doesNotMatch(why.slice(0, why.indexOf('id="aps-vs-ai"')).replace(/<!--[\s\S]*?-->/g, ''), AI);
});

test('every local link and picture exists', () => {
    for (const { name: page, html } of built) {
        for (const [, name] of html.matchAll(/(?:href|src)="\.\/([A-Za-z0-9_./-]+)/g)) assert.ok(exists(name), `${page}: ${name}`);
        for (const [, id] of html.matchAll(/href="#([a-z]+)"/g)) assert.ok(html.includes(`id="${id}"`), `${page}: #${id}`);
    }
    const listed = [...read('website-app/src/site/modules.ts').matchAll(/article: '\.\/([\w-]+)', picture: '([^']+)'/g)];
    assert.equal(listed.length, 7);
    for (const [, article, picture] of listed) {
        assert.ok(exists(article), article);
        for (const lang of ['en', 'vi', 'de']) assert.ok(exists(`assets/${picture.replace('*', lang)}`), picture);
    }
});

test('links to a part of the Platform, Why APS or About page arrive, those from before the redesign too', () => {
    const targets = new Set([
        // The addresses of the parts before the redesign: nothing on the site uses most of them, but bookmarks and other sites may.
        ...['matrix-fit', 'platform', 'horizon-strategic', 'horizon-tactical', 'horizon-operational', 'horizon-cross'].map(id => `platform#${id}`),
        ...['data-phases', 'industry-40', 'analytics', 'proof-foundation', 'aps-vs-ai'].map(id => `why-aps#${id}`),
        ...['about-who', 'about-what', 'about-vision', 'about-why'].map(id => `about#${id}`),
    ]);
    for (const name of fs.readdirSync(root).filter(file => file.endsWith('.html') && !/^(design|home-draft)/.test(file))) {
        for (const [, target] of read(name).matchAll(/\/((?:platform|why-aps|about)#[\w-]*\w)(?![\w-])/g)) targets.add(target);
    }
    for (const target of targets) {
        const [page, id] = target.split('#');
        assert.ok(built.find(({ name }) => name === `${page}.html`).html.includes(`id="${id}"`), target);
    }
});

test('links that say what the visitor wants match a choice of the contact form', () => {
    const form = built.find(page => page.name === 'contact.html').html;
    const wishes = built.flatMap(({ html }) => [...html.matchAll(/href="\.\/contact#([\w-]+)"/g)].map(match => match[1]));
    assert.ok(wishes.length >= 4);
    for (const link of wishes) {
        const [wish, topic] = link.split('-'); // such as build, or demo-routes from an article
        assert.ok(form.includes(`name="wish" value="${wish}"`), link);
        if (topic) assert.ok(form.includes(`name="topic" value="${topic}"`), link);
        // An element with this id would make the browser scroll to it.
        assert.ok(!form.includes(`id="${link}"`), link);
    }
    for (const name of articles) assert.match(built.find(page => page.name === `${name}.html`).html, /href="\.\/contact#demo-[a-z]+"/, name);
});

test('the contact page names the company as the imprint does', () => {
    const { html } = built.find(page => page.name === 'contact.html');
    for (const part of ['Operartis Analytics GmbH', 'Yorckstraße 30', '67061 Ludwigshafen am Rhein', 'info@operartis.io']) {
        assert.ok(html.includes(part) && read('imprint.html').includes(part), part);
    }
});

test('planned tools are marked as not available', () => {
    const { html } = built.find(page => page.name === 'platform.html');
    const roadmap = html.slice(html.indexOf('id="next"'));
    assert.match(roadmap, /planned and not available yet/);
    assert.equal([...roadmap.matchAll(/<h3 data-t="next\.\d"/g)].length, 6);
});

test('every article is in the blog and the sitemap, and can be shared with its own address and picture', () => {
    assert.equal(articles.length, 7);
    const blog = built.find(page => page.name === 'blog.html').html;
    const dates = [...blog.matchAll(/<time datetime="([\d-]+)"/g)].map(match => match[1]);
    assert.deepEqual(dates, [...dates].sort().reverse(), 'newest first');
    assert.equal(dates.length, 7);
    for (const name of articles) {
        const { html } = built.find(page => page.name === `${name}.html`);
        assert.ok(blog.includes(`href="./${name}"`), name);
        assert.ok(read('sitemap.xml').includes(`<loc>https://operartis.io/${name}</loc>`), name);
        assert.ok(html.includes(`<link rel="canonical" href="https://operartis.io/${name}">`), name);
        assert.match(html, /<meta property="og:type" content="article">/);
        assert.ok(exists(html.match(/og:image" content="https:\/\/operartis\.io\/([^"]+)"/)[1]), name);
        assert.equal([...html.matchAll(/<h1/g)].length, 1, name);
    }
});

test('the legal pages stay out of search engines until counsel has reviewed their texts', () => {
    for (const name of ['privacy', 'imprint', 'terms']) {
        assert.match(read(`${name}.html`), /<meta name="robots" content="noindex">/, name);
        assert.match(read(`website-app/${name}.html`), /BEFORE GOING LIVE: have the text reviewed by legal counsel/, name);
        assert.ok(!read('sitemap.xml').includes(`operartis.io/${name}`), name);
    }
});
