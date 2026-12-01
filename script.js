'use strict';
// Обрано Vue 3: CDN і HTML-шаблони дають реактивні компоненти без збірки та JSX.
// renderProjects із практикуму 7 замінено v-for і компонентом PortfolioItem.
// Галерея, форма й фотоальбом оновлюються через стан Vue без ручного DOM API.
const API_URL = 'https://jsonplaceholder.typicode.com/photos';
const ALBUMS_URL = 'https://jsonplaceholder.typicode.com/albums/';
const REQUEST_TIMEOUT_MS = 12000;

const INITIAL_WORKS = [
                { id: 1, title: 'Навчальний лендинг', year: 2021, category: 'Вебдизайн',
                  imageUrl: 'assets/img/project1.svg',
                  description: 'Навчальний макет односторінкового сайту з навігацією, блоком послуг і контактною інформацією.' },
                { id: 2, title: 'Навчальна айдентика', year: 2022, category: 'Графічний дизайн',
                  imageUrl: 'assets/img/project2.svg',
                  description: 'Добірка навчальних ескізів фірмового стилю: кольори, типографіка та композиція рекламних матеріалів.' },
                { id: 3, title: 'Макет каталогу', year: 2023, category: 'Вебдизайн',
                  imageUrl: 'assets/img/project2.svg',
                  description: 'Макет каталогу з картками товарів і чіткою візуальною ієрархією для зручного перегляду на різних екранах.' },
                { id: 4, title: 'Афіша події', year: 2024, category: 'Графічний дизайн',
                  imageUrl: 'assets/img/project3.svg',
                  description: 'Навчальна афіша культурної події з акцентом на назві, даті та місці проведення.' },
                { id: 5, title: 'Дизайн галереї', year: 2025, category: 'Вебдизайн',
                  imageUrl: 'assets/img/project1.svg',
                  description: 'Адаптивна галерея для презентації візуальних робіт із мініатюрами та короткими описами.' },
                { id: 6, title: 'Макет портфоліо', year: 2026, category: 'Вебдизайн',
                  imageUrl: 'assets/img/project3.svg',
                  description: 'Навчальне портфоліо з розділами про автора, прикладами робіт і формою додавання нової роботи.' }
            ];

const PortfolioItem = {
    name: 'PortfolioItem',
    props: {
        id: { type: [Number, String], required: true },
        title: { type: String, required: true },
        year: { type: Number, required: true },
        category: { type: String, required: true },
        thumbnailUrl: { type: String, required: true },
        description: { type: String, required: true },
        busy: { type: Boolean, default: false },
        detail: { type: Boolean, default: false }
    },
    emits: ['toggle', 'edit', 'remove'],
    computed: { detailHref() { return '#/works/' + encodeURIComponent(String(this.id)); } },
    data() {
        // Кожна картка має незалежний локальний прапорець.
        return { expanded: false };
    },
    methods: {
        toggleDescription() {
            this.expanded = !this.expanded;
            this.$emit('toggle', { id: this.id, title: this.title, expanded: this.expanded });
        }
    },
    template: `
        <article class="project-card" :data-project-id="id">
            <h3>{{ title }}</h3>
            <!-- Практикум 12: рамка обрізає збільшене фото, не зсуваючи текст. -->
            <div class="project-image">
                <img :src="thumbnailUrl" :alt="'Ескіз роботи «' + title + '»'" loading="lazy">
            </div>
            <p>Рік: {{ year }}</p>
            <p>{{ category }}</p>
            <a v-if="!detail" :href="detailHref" data-link class="work-detail-link">Відкрити роботу</a>
            <button v-if="!detail" type="button" class="description-toggle"
                :aria-expanded="expanded" :aria-controls="'description-' + id"
                @click="toggleDescription">
                {{ expanded ? 'Згорнути опис' : 'Показати опис' }}
            </button>
            <div class="card-actions">
                <button type="button" :disabled="busy" @click="$emit('edit', id)"
                    :aria-label="'Редагувати роботу «' + title + '»'">Редагувати</button>
                <button type="button" class="delete-work" :disabled="busy" @click="$emit('remove', id)"
                    :aria-label="'Видалити роботу «' + title + '»'">Видалити</button>
            </div>
            <p v-show="detail || expanded" :id="'description-' + id" class="project-description">
                {{ description }}
            </p>
        </article>`
};

Vue.createApp({
    name: 'PortfolioApp',
    components: { PortfolioItem },
    data() {
        return {
            // Масив попередніх робіт тепер належить реактивному стану застосунку.
            works: [], storageReady: false, storageBusy: false, storageError: '', storageWarning: '',
            editingId: null,
            route: { name: 'gallery', category: 'all', title: 'Мої роботи' },
            currentYear: new Date().getFullYear(),
            draft: { title: '', year: '', category: 'Вебдизайн', imageUrl: 'assets/img/project1.svg', description: '' },
            formStatus: '', lastAction: '', albumId: 1, loadedAlbumId: null,
            photos: [], isLoading: false, albumError: ''
        };
    },
    computed: {
        // URL є єдиним джерелом вибраної категорії, включно з back/forward.
        selectedCategory: {
            get() { return this.route.category || 'all'; },
            set(category) { AppRouter.navigate(category === 'all' ? '/' : '/category/' + encodeURIComponent(category)); }
        },
        detailWork() { return this.works.find(work => String(work.id) === this.route.id); },
        filteredWorks() {
            return this.selectedCategory === 'all' ? this.works :
                this.works.filter(work => work.category === this.selectedCategory);
        },
        yearError() {
            const year = Number(this.draft.year);
            return this.draft.year !== '' && (!Number.isInteger(year) || year < 2000 || year > this.currentYear)
                ? `Введіть цілий рік від 2000 до ${this.currentYear}.` : '';
        },
        albumSource() { return `${API_URL}?albumId=${this.albumId}`; }
    },
    methods: {
        categoryHref(category) { return '#/category/' + encodeURIComponent(category); },
        activateView(view) {
            this.route = view;
            document.title = `${view.title} | Портфоліо Ростислава Пашка`;
            // Vue замінює view в одному main; дані, чернетка і кеш альбому залишаються.
            this.$nextTick(() => {
                document.querySelector('#app [data-page-title]')?.focus({ preventScroll: true });
                window.scrollTo(0, 0);
            });
            if (view.name === 'album' && this.loadedAlbumId === null && !this.isLoading) this.loadData();
        },
        onItemToggle({ title, expanded }) {
            // Подія дитини оновлює повідомлення у стані батьківського компонента.
            this.lastAction = `${expanded ? 'Розгорнуто' : 'Згорнуто'} опис роботи «${title}».`;
        },
        async initialiseWorks() {
            this.storageBusy = true;
            this.storageError = '';
            try {
                this.works = await WorkStorage.initialise(INITIAL_WORKS);
                this.storageWarning = WorkStorage.warning;
                this.storageReady = true;
            } catch (error) {
                this.storageError = 'Не вдалося відкрити IndexedDB. Дозволь зберігання даних для цього сайту та натисни «Повторити».';
                console.error('Відкриття IndexedDB:', error);
            } finally { this.storageBusy = false; }
        },
        resetDraft() {
            this.editingId = null;
            this.draft = { title: '', year: '', category: 'Вебдизайн',
                imageUrl: 'assets/img/project1.svg', description: '' };
        },
        editProject(id) {
            if (this.storageBusy) return;
            const work = this.works.find(work => work.id === id);
            if (!work) return;
            this.editingId = id;
            this.draft = { ...work };
            if (this.route.name === 'detail') AppRouter.navigate('/');
            this.formStatus = `Редагування роботи «${work.title}». Зміни поля у формі нижче.`;
        },
        async addProject() {
            if (!this.storageReady || this.storageBusy) return;
            if (!this.draft.title.trim() || !this.draft.description.trim() ||
                this.yearError || this.draft.year === '') {
                this.formStatus = 'Перевірте назву, опис та рік роботи.';
                return;
            }
            const editing = this.editingId !== null;
            let record;
            try {
                record = WorkStorage.normaliseWork({ ...this.draft,
                    year: Number(this.draft.year),
                    id: editing ? this.editingId : crypto.randomUUID() });
            } catch {
                this.formStatus = 'Перевірте дані. Для зображення потрібна HTTP(S) адреса або шлях до файлу сайту.';
                return;
            }
            await this.persistChange(async () => {
                if (editing) await WorkStorage.updateItem(record);
                else await WorkStorage.addItem(record);
            }, `${editing ? 'Оновлено' : 'Додано'} роботу «${record.title}». Збережено в IndexedDB.`);
            if (!this.storageError) this.resetDraft();
        },
        async removeProject(id) {
            const work = this.works.find(work => work.id === id);
            if (!work) return;
            await this.persistChange(() => WorkStorage.deleteItem(id),
                `Видалено роботу «${work.title}» зі списку та IndexedDB.`);
            if (!this.storageError && this.editingId === id) this.resetDraft();
        },
        async persistChange(action, message) {
            if (!this.storageReady || this.storageBusy) return;
            this.storageBusy = true;
            this.storageError = '';
            this.formStatus = '';
            try {
                await action();
                // Джерело рендеру після кожної CRUD-операції — фактичні записи бази.
                this.works = await WorkStorage.getAllItems();
                WorkStorage.saveToLocalStorage(this.works);
                this.storageWarning = WorkStorage.warning;
                this.formStatus = message;
            } catch (error) {
                this.storageError = 'Не вдалося зберегти зміну. Перевір доступ до сховища та повтори дію.';
                console.error('Збереження роботи:', error);
            } finally { this.storageBusy = false; }
        },
        async loadData() {
            const id = Number(this.albumId);
            if (this.isLoading || !Number.isSafeInteger(id) || id < 1) return;
            this.isLoading = true;
            this.albumError = '';
            this.photos = [];
            this.loadedAlbumId = null;
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
            try {
                const checkResponse = response => {
                    if (!response.ok) {
                        const error = new Error(`HTTP ${response.status}`);
                        error.status = response.status;
                        throw error;
                    }
                };
                const albumResponse = await fetch(`${ALBUMS_URL}${id}`, { signal: controller.signal });
                checkResponse(albumResponse);
                const response = await fetch(`${API_URL}?albumId=${id}`, { signal: controller.signal });
                checkResponse(response);
                const data = await response.json();
                if (!Array.isArray(data)) throw new Error('Очікувався масив фотографій');
                if (data.length === 0) {
                    const error = new Error('Порожній альбом');
                    error.status = 404;
                    throw error;
                }
                const ids = new Set();
                this.photos = data.map(photo => {
                    if (!Number.isSafeInteger(photo.id) || ids.has(photo.id) ||
                        typeof photo.title !== 'string' || typeof photo.thumbnailUrl !== 'string' ||
                        new URL(photo.thumbnailUrl).protocol !== 'https:') {
                        throw new Error('Некоректна структура фотографії');
                    }
                    ids.add(photo.id);
                    return { id: photo.id, title: photo.title, thumbnailUrl: photo.thumbnailUrl, imageFailed: false };
                });
                this.loadedAlbumId = id;
                console.log(`JSONPlaceholder: альбом ${id}`, data);
            } catch (error) {
                this.photos = [];
                this.albumError = error.status === 404 ? 'Альбом не знайдено' :
                    'Не вдалося завантажити альбом. Перевір з’єднання та натисни «Оновити».';
                console.error('Помилка завантаження фотоальбому:', error);
            } finally {
                clearTimeout(timeoutId);
                this.isLoading = false;
            }
        }
    },
    mounted() {
        console.log('Пашко Ростислав | ІП-53 | Практикум №13 | Варіант 2 | Власний hash-роутер');
        this.initialiseWorks();
        AppRouter.start(view => this.activateView(view));
    },
    beforeUnmount() { AppRouter.stop(); }
}).mount('#app');
