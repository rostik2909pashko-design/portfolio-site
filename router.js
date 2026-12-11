'use strict';

// Практикум 13: власний hash-роутер без Vue Router чи іншої бібліотеки.
// View-функції передають стан спільному рендереру; дані й компоненти не дублюються.
const AppRouter = (() => {
    function renderHome({ show }) {
        show({ name: 'gallery', category: 'all', title: 'Мої роботи' });
    }
    function renderWorkDetail({ show, params }) {
        show({ name: 'detail', id: params.id, title: 'Деталі роботи' });
    }
    function renderCategory({ show, params }) {
        show({ name: 'gallery', category: params.category, title: `Категорія: ${params.category}` });
    }
    function renderAlbum({ show }) { show({ name: 'album', title: 'Каталог сервера' }); }
    function renderAbout({ show }) { show({ name: 'about', title: 'Про мене' }); }
    function renderNotFound({ show, path }) {
        show({ name: 'not-found', path, title: 'Сторінку не знайдено' });
    }

    // Три маршрути варіанта 2 та окремі екрани попередніх розділів портфоліо.
    const routes = [
        { path: '/', view: renderHome },
        { path: '/works/:id', view: renderWorkDetail },
        { path: '/category/:category', view: renderCategory },
        { path: '/album', view: renderAlbum },
        { path: '/about', view: renderAbout }
    ];

    function matchRoute(path) {
        if (typeof path !== 'string' || !path.startsWith('/')) return null;
        const normalised = path === '/' ? '/' : path.replace(/\/$/, '');
        const parts = normalised === '/' ? [] : normalised.slice(1).split('/');
        if (parts.some(part => !part)) return null;
        let decoded;
        try { decoded = parts.map(decodeURIComponent); }
        catch { return null; } // Пошкоджене %XX-кодування також дає сторінку 404.
        for (const route of routes) {
            const pattern = route.path === '/' ? [] : route.path.slice(1).split('/');
            if (pattern.length !== decoded.length) continue;
            const params = {};
            const matches = pattern.every((part, index) => {
                if (part.startsWith(':')) {
                    params[part.slice(1)] = decoded[index];
                    return true;
                }
                return part === decoded[index];
            });
            if (matches) return { view: route.view, params, pattern: route.path };
        }
        return null;
    }

    let showView;
    function render() {
        const legacy = { works: '/', about: '/about', album: '/album', contacts: '/about' };
        const hash = location.hash.slice(1);
        const path = Object.hasOwn(legacy, hash) ? legacy[hash] : hash || '/';
        const match = matchRoute(path);
        if (match) match.view({ show: showView, params: match.params });
        else renderNotFound({ show: showView, path });
        document.querySelectorAll('nav a[data-link]').forEach(link => {
            if (link.hash === `#${path}`) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });
    }

    function navigate(path) {
        if (typeof path !== 'string' || !path.startsWith('/')) return;
        // Зміна hash створює запис історії; back/forward викличуть hashchange.
        if (location.hash === `#${path}`) render();
        else location.hash = path;
    }

    function onLinkClick(event) {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
            event.metaKey || event.shiftKey || event.altKey) return;
        const link = event.target.closest?.('a[data-link]');
        if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
        const url = new URL(link.href, location.href);
        if (url.origin !== location.origin || url.pathname !== location.pathname ||
            url.search !== location.search || !url.hash.startsWith('#/')) return;
        event.preventDefault();
        navigate(url.hash.slice(1));
    }

    function stop() {
        window.removeEventListener('hashchange', render);
        document.removeEventListener('click', onLinkClick);
        document.removeEventListener('DOMContentLoaded', render);
    }
    function start(renderer) {
        stop();
        showView = renderer;
        window.addEventListener('hashchange', render);
        document.addEventListener('click', onLinkClick);
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', render, { once: true });
        } else render();
    }
    return { routes, matchRoute, navigate, start, stop };
})();
