'use strict';

// Практикум 11, варіант 2: один store works з keyPath id у PortfolioDB, версія 1.
const WorkStorage = (() => {
    const DB_NAME = 'PortfolioDB';
    const STORE_NAME = 'works';
    const LOCAL_KEY = 'portfolioWorks';
    const MIGRATED_KEY = 'portfolioWorksMigrated';
    let connection;
    let warning = '';
    let created = false;

    const FALLBACK_IMAGE = 'assets/img/project1.svg';

    // Практикум 15: URL не є HTML. Не зберігаємо credentials і віддалений HTTP.
    function validateImageUrl(value) {
        if (typeof value !== 'string' || !value.trim() || /[<>"\u0000-\u001f\u007f]/.test(value)) {
            throw new Error('Некоректна адреса зображення');
        }
        const url = new URL(value.trim(), location.href);
        const localDevelopment = url.protocol === 'http:' && url.origin === location.origin &&
            ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
        if (url.username || url.password || !(url.protocol === 'https:' || localDevelopment)) {
            throw new Error('Потрібен HTTPS URL без логіна та пароля або локальний файл сайту');
        }
        return value.trim();
    }

    function safeImageUrl(value) {
        try { return validateImageUrl(value); }
        catch { return FALLBACK_IMAGE; }
    }

    // Старі записи не втрачають назву й опис: замінюємо лише небезпечне фото.
    // normaliseWork залишає тільки шість потрібних полів, відкидаючи зайві дані.
    function normaliseStoredWork(work) {
        return normaliseWork({ ...work,
            imageUrl: safeImageUrl(work.imageUrl ?? work.thumbnailUrl ?? work.image) });
    }

    // Перетворює запис на звичайний об’єкт, придатний для structured clone в IndexedDB.
    function normaliseWork(work) {
        const imageUrl = validateImageUrl(work.imageUrl ?? work.thumbnailUrl ?? work.image);
        const idValid = typeof work.id === 'string' ? work.id.trim() !== '' : Number.isSafeInteger(work.id);
        if (!idValid || typeof work.title !== 'string' || !work.title.trim() ||
            typeof imageUrl !== 'string' || !imageUrl.trim() ||
            !['Вебдизайн', 'Графічний дизайн'].includes(work.category) ||
            typeof work.description !== 'string') throw new Error('Некоректний запис роботи');
        const year = work.year ?? new Date().getFullYear();
        if (!Number.isInteger(year) || year < 2000 || year > new Date().getFullYear()) {
            throw new Error('Некоректний рік роботи');
        }
        return { id: work.id, title: work.title.trim(), imageUrl: imageUrl.trim(),
            category: work.category, description: work.description.trim(), year };
    }

    // localStorage зберігає лише рядки: масив серіалізується в JSON.
    function saveToLocalStorage(items) {
        try {
            localStorage.setItem(LOCAL_KEY, JSON.stringify(items.map(normaliseWork)));
            warning = '';
            return true;
        } catch (error) {
            warning = 'Не вдалося оновити копію в localStorage. Основні дані зберігаються в IndexedDB.';
            console.warn('localStorage:', error);
            return false;
        }
    }

    // Пошкоджений JSON або заборона доступу не повинні зупиняти застосунок.
    function loadFromLocalStorage() {
        try {
            const raw = localStorage.getItem(LOCAL_KEY);
            if (raw === null) return [];
            const items = JSON.parse(raw);
            if (!Array.isArray(items)) throw new Error('Очікувався масив робіт');
            const result = items.map(normaliseStoredWork);
            if (new Set(result.map(w => w.id)).size !== result.length) throw new Error('Повторні id');
            return result;
        } catch (error) {
            warning = 'Дані localStorage недоступні або пошкоджені. Працюємо з IndexedDB.';
            console.warn('Читання localStorage:', error);
            return [];
        }
    }

    // Схема створюється лише під час onupgradeneeded, а відкриття повертає Promise.
    function openDB() {
        if (!connection) {
            connection = new Promise((resolve, reject) => {
                let blocked = false;
                const request = indexedDB.open(DB_NAME, 1);
                request.onupgradeneeded = () => {
                    const db = request.result;
                    if (!db.objectStoreNames.contains(STORE_NAME)) {
                        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                        created = true;
                    }
                };
                request.onsuccess = () => {
                    const db = request.result;
                    if (blocked) { db.close(); return; }
                    db.onversionchange = () => { db.close(); connection = null; };
                    resolve(db);
                };
                request.onerror = () => reject(request.error);
                request.onblocked = () => {
                    blocked = true;
                    reject(new Error('Закрийте інші вкладки портфоліо та повторіть спробу.'));
                };
            }).catch(error => { connection = null; throw error; });
        }
        return connection;
    }

    // Успіх визначається завершенням транзакції, а не окремого запиту.
    async function transact(mode, operation) {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, mode);
            let result;
            tx.oncomplete = () => resolve(result);
            tx.onerror = () => reject(tx.error || new Error('Помилка транзакції'));
            tx.onabort = () => reject(tx.error || new Error('Транзакцію скасовано'));
            try {
                operation(tx.objectStore(STORE_NAME), value => { result = value; });
            } catch (error) {
                tx.abort();
                reject(error);
            }
        });
    }

    // CREATE: add відхиляє повторний id, щоб нова робота не перезаписала наявну.
    async function addItem(item) {
        const record = normaliseWork(item);
        await transact('readwrite', store => store.add(record));
    }

    // READ: отримує всі роботи після завершення readonly транзакції.
    async function getAllItems() {
        const items = await readRawItems();
        return items.map(normaliseStoredWork);
    }

    async function readRawItems() {
        return transact('readonly', (store, done) => {
            const request = store.getAll();
            request.onsuccess = () => done(request.result);
        });
    }

    // UPDATE: put з тим самим id оновлює роботу без дубліката.
    async function updateItem(item) {
        const record = normaliseWork(item);
        await transact('readwrite', store => {
            const request = store.get(record.id);
            request.onsuccess = () => {
                if (request.result) store.put(record);
                else store.transaction.abort();
            };
        });
    }

    // DELETE: видаляє лише запис із переданим ключем.
    async function deleteItem(id) {
        await transact('readwrite', store => store.delete(id));
    }

    // Одноразова атомарна міграція: перевірка порожнього store і всі put в одній транзакції.
    async function migrateFromLocalStorage() {
        let migrated;
        try { migrated = localStorage.getItem(MIGRATED_KEY) === 'true'; }
        catch { return false; }
        if (migrated) return false;
        const items = loadFromLocalStorage();
        if (!items.length) return false;
        const imported = await transact('readwrite', (store, done) => {
            const count = store.count();
            count.onsuccess = () => {
                done(count.result === 0);
                if (count.result === 0) items.forEach(item => store.put(item));
            };
        });
        // Прапорець встановлюється лише після commit: невдала міграція може бути повторена.
        try { localStorage.setItem(MIGRATED_KEY, 'true'); }
        catch { warning = 'Дані перенесено, але не вдалося зберегти позначку міграції.'; }
        return imported;
    }

    // На чистому першому запуску переносить шість навчальних робіт через localStorage.
    async function initialise(seed) {
        warning = '';
        await openDB();
        let raw, migrated;
        try {
            raw = localStorage.getItem(LOCAL_KEY);
            migrated = localStorage.getItem(MIGRATED_KEY) === 'true';
        } catch { warning = 'localStorage недоступне. Основне сховище IndexedDB працює.'; }
        if (created && raw === null && !migrated && !saveToLocalStorage(seed)) {
            await transact('readwrite', store => seed.map(normaliseWork).forEach(w => store.put(w)));
        }
        await migrateFromLocalStorage();
        // Якщо localStorage заборонене, нова IndexedDB все одно отримує початкові дані.
        if (created && raw === undefined && !(await getAllItems()).length) {
            await transact('readwrite', store => seed.map(normaliseWork).forEach(w => store.put(w)));
        }
        created = false;
        const rawItems = await readRawItems();
        const safeItems = rawItems.map(normaliseStoredWork);
        if (JSON.stringify(rawItems) !== JSON.stringify(safeItems)) {
            await transact('readwrite', store => safeItems.forEach(item => store.put(item)));
            const copied = saveToLocalStorage(safeItems);
            warning = 'Старі записи перевірено: небезпечні адреси зображень замінено ескізом, зайві поля прибрано.' +
                (copied ? '' : ' Копію localStorage оновити не вдалося.');
        } else {
            // Оновлюємо й стару резервну копію, навіть якщо основна база вже безпечна.
            try {
                const copy = localStorage.getItem(LOCAL_KEY);
                if ((safeItems.length || migrated) && copy !== null &&
                    JSON.stringify(JSON.parse(copy)) !== JSON.stringify(safeItems)) {
                    saveToLocalStorage(safeItems);
                }
            } catch { /* Недоступність/пошкодження localStorage вже оброблено вище. */ }
        }
        return safeItems;
    }
    return { openDB, addItem, updateItem, getAllItems, deleteItem, initialise,
        migrateFromLocalStorage, saveToLocalStorage, loadFromLocalStorage, normaliseWork,
        validateImageUrl, safeImageUrl,
        get warning() { return warning; } };
})();
