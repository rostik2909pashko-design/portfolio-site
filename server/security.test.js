'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname, '../storage.js'), 'utf8');
const sample = { id: 7, title: 'Тест', description: 'Опис', year: 2026,
    category: 'Вебдизайн', imageUrl: 'assets/img/project1.svg' };
function setup(href = 'https://example.test/portfolio/') {
    const entries = new Map();
    const context = vm.createContext({ URL, console: { warn() {} }, location: new URL(href),
        localStorage: { getItem: key => entries.get(key) ?? null,
            setItem: (key, value) => entries.set(key, value) } });
    vm.runInContext(code + ';globalThis.storage = WorkStorage;', context);
    return { storage: context.storage, entries };
}
test('image policy permits HTTPS and relative site images', () => {
    const { storage } = setup();
    for (const url of [sample.imageUrl, 'https://images.example.test/photo.jpg?size=300'])
        assert.equal(storage.normaliseWork({ ...sample, imageUrl: url }).imageUrl, url);
});
test('remote HTTP is rejected even from local development', () => {
    for (const href of ['https://example.test/', 'http://127.0.0.1:3000/'])
        assert.throws(() => setup(href).storage.normaliseWork({ ...sample, imageUrl: 'http://example.com/photo.jpg' }));
});
test('loopback HTTP is allowed only on the same origin', () => {
    const { storage } = setup('http://127.0.0.1:3000/');
    assert.equal(storage.validateImageUrl(sample.imageUrl), sample.imageUrl);
    assert.throws(() => storage.validateImageUrl('http://127.0.0.1:9000/photo.jpg'));
});
test('synthetic credentials never enter new localStorage copies', () => {
    const { storage, entries } = setup();
    const unsafe = { ...sample, imageUrl: 'https://demo:demo-password@example.com/photo.jpg' };
    assert.throws(() => storage.normaliseWork(unsafe));
    assert.equal(storage.saveToLocalStorage([unsafe]), false);
    assert.equal(entries.has('portfolioWorks'), false);
});
test('HTML, script/data schemes and control characters cannot be image URLs', () => {
    const { storage } = setup();
    for (const url of ['<img src=x onerror="alert(1)">', 'javascript:alert(1)', 'data:image/svg+xml,<svg/>', 'file:///tmp/a.jpg', 'https://exa\nmple.com/a.jpg'])
        assert.throws(() => storage.validateImageUrl(url));
});
test('untrusted image attributes use a fallback', () => {
    const { storage } = setup();
    assert.equal(storage.safeImageUrl('javascript:alert(1)'), sample.imageUrl);
    assert.equal(storage.safeImageUrl('https://demo:demo-password@example.com/a.jpg'), sample.imageUrl);
});
test('legacy localStorage retains text while removing unsafe URL and extra fields', () => {
    const { storage, entries } = setup();
    entries.set('portfolioWorks', JSON.stringify([{ ...sample,
        imageUrl: 'https://demo:demo-password@example.com/a.jpg', password: 'fake-unused-field' }]));
    const item = storage.loadFromLocalStorage()[0];
    assert.equal(item.imageUrl, sample.imageUrl);
    assert.equal(item.title, sample.title);
    assert.equal('password' in item, false);
    assert.equal(Object.keys(item).length, 6);
});
test('XSS payload remains unchanged text data through storage normalisation', () => {
    const { storage } = setup();
    const payload = `<img src=x onerror="alert('XSS')">`;
    const item = storage.normaliseWork({ ...sample, title: payload, description: payload });
    assert.equal(item.title, payload); assert.equal(item.description, payload);
});
