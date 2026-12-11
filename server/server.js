'use strict';

// Практикум 14: власні JSON-ендпоінти та клієнтська статика на одному origin.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const works = require('./works.json');
const root = path.resolve(__dirname, '..');
// Роздаємо тільки ресурси сайту, а не .git, конфігурації чи код сервера.
const files = new Map([
    ['/', ['index.html', 'text/html; charset=utf-8']],
    ['/index.html', ['index.html', 'text/html; charset=utf-8']],
    ['/css/style.css', ['css/style.css', 'text/css; charset=utf-8']],
    ...['script.js', 'router.js', 'storage.js'].map(name =>
        ['/' + name, [name, 'text/javascript; charset=utf-8']]),
    ...[1, 2, 3].map(id => [`/assets/img/project${id}.svg`,
        [`assets/img/project${id}.svg`, 'image/svg+xml']])
]);

function sendJson(res, status, data, head = false) {
    const body = Buffer.from(JSON.stringify(data));
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': body.length, 'Cache-Control': 'no-store' });
    res.end(head ? undefined : body);
}

function createPortfolioServer({ log = console.log } = {}) {
    return http.createServer(async (req, res) => {
        res.on('finish', () => log(`${req.method} ${req.url} ${res.statusCode}`));
        try {
            const url = new URL(req.url, 'http://localhost');
            const pathname = decodeURIComponent(url.pathname);
            const head = req.method === 'HEAD';
            if (!['GET', 'HEAD'].includes(req.method)) {
                res.setHeader('Allow', 'GET, HEAD');
                sendJson(res, 405, { error: 'Метод не підтримується' });
                return;
            }
            if (pathname === '/api/works') {
                sendJson(res, 200, works, head);
                return;
            }
            const detail = /^\/api\/works\/([^/]+)$/.exec(pathname);
            if (detail) {
                const work = works.find(item => String(item.id) === detail[1]);
                sendJson(res, work ? 200 : 404,
                    work || { error: 'Роботу не знайдено' }, head);
                return;
            }
            const resource = files.get(pathname);
            if (!resource) {
                sendJson(res, 404, { error: 'Ресурс не знайдено' }, head);
                return;
            }
            const body = await fs.readFile(path.join(root, resource[0]));
            res.writeHead(200, { 'Content-Type': resource[1],
                'Content-Length': body.length, 'Cache-Control': 'no-cache' });
            res.end(head ? undefined : body);
        } catch (error) {
            sendJson(res, error instanceof URIError ? 400 : 500,
                { error: error instanceof URIError ? 'Некоректна адреса' : 'Помилка сервера' });
        }
    });
}

if (require.main === module) {
    const port = Number(process.env.PORT || 3000);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        console.error('PORT має бути цілим числом від 1 до 65535.');
        process.exitCode = 1;
    } else {
        const server = createPortfolioServer();
        server.on('error', error => { console.error('Не вдалося запустити сервер:', error.message); process.exitCode = 1; });
        server.listen(port, '127.0.0.1', () => console.log(`Портфоліо: http://127.0.0.1:${port}/`));
    }
}
module.exports = { createPortfolioServer };
