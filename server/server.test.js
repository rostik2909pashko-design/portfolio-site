'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createPortfolioServer } = require('./server');
let server, base;
before(async () => {
    server = createPortfolioServer({ log() {} });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { await new Promise(resolve => server.close(resolve)); });
test('GET list returns six domain records and JSON content type', async () => {
    const res = await fetch(base + '/api/works');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('Content-Type'), /application\/json/);
    const rows = await res.json();
    assert.equal(rows.length, 6);
    assert.equal(new Set(rows.map(row => row.id)).size, 6);
    for (const row of rows) for (const key of ['id', 'title', 'imageUrl', 'category', 'description']) assert.ok(key in row);
});
test('GET detail returns only the requested work', async () => {
    const row = await (await fetch(base + '/api/works/2')).json();
    assert.equal(row.id, 2); assert.equal(row.title, 'Навчальна айдентика');
});
test('missing id and unknown endpoint return 404 JSON', async () => {
    for (const url of ['/api/works/999999', '/api/nope', '/missing.html']) {
        const res = await fetch(base + url); assert.equal(res.status, 404);
        assert.equal(typeof (await res.json()).error, 'string');
    }
});
test('same server supplies HTML, scripts, styles and images', async () => {
    for (const [url, type] of [['/', 'text/html'], ['/script.js', 'javascript'], ['/router.js', 'javascript'],
        ['/storage.js', 'javascript'], ['/css/style.css', 'text/css'], ['/assets/img/project1.svg', 'image/svg']]) {
        const res = await fetch(base + url); assert.equal(res.status, 200, url);
        assert.ok(res.headers.get('Content-Type').includes(type)); assert.ok((await res.text()).length);
    }
});
test('HEAD supplies headers without a response body', async () => {
    const res = await fetch(base + '/api/works', { method: 'HEAD' });
    assert.equal(res.status, 200); assert.ok(Number(res.headers.get('Content-Length')) > 0);
    assert.equal(await res.text(), '');
});
test('unsupported write methods return 405 and Allow', async () => {
    const res = await fetch(base + '/api/works', { method: 'POST', body: '{}' });
    assert.equal(res.status, 405); assert.equal(res.headers.get('Allow'), 'GET, HEAD');
});
test('malformed percent encoding returns 400 JSON', async () => {
    const res = await fetch(base + '/api/%E0%A4%A'); assert.equal(res.status, 400);
    assert.ok((await res.json()).error);
});
test('private project and server files cannot be downloaded', async () => {
    for (const url of ['/.git/config', '/server/server.js', '/server/works.json', '/.env', '/README.md', '/css/%2e%2e/server/package.json']) {
        const res = await fetch(base + url); assert.equal(res.status, 404, url);
    }
});
