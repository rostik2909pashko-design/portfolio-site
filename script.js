'use strict';
// Обрано Vue 3: CDN і HTML-шаблони дають реактивні компоненти без збірки та JSX.
// renderProjects із практикуму 7 замінено v-for і компонентом PortfolioItem.
// Галерея, форма й фотоальбом оновлюються через стан Vue без ручного DOM API.
const API_URL = 'https://jsonplaceholder.typicode.com/photos';
const ALBUMS_URL = 'https://jsonplaceholder.typicode.com/albums/';
const REQUEST_TIMEOUT_MS = 12000;

const PortfolioItem = {
    name: 'PortfolioItem',
    props: {
        id: { type: Number, required: true },
        title: { type: String, required: true },
        year: { type: Number, required: true },
        category: { type: String, required: true },
        thumbnailUrl: { type: String, required: true },
        description: { type: String, required: true }
    },
    emits: ['toggle'],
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
            <img :src="thumbnailUrl" :alt="'Ескіз роботи «' + title + '»'" loading="lazy">
            <p>Рік: {{ year }}</p>
            <p>{{ category }}</p>
            <button type="button" class="description-toggle"
                :aria-expanded="expanded" :aria-controls="'description-' + id"
                @click="toggleDescription">
                {{ expanded ? 'Згорнути опис' : 'Показати опис' }}
            </button>
            <p v-show="expanded" :id="'description-' + id" class="project-description">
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
            works: [
                { id: 1, title: 'Навчальний лендинг', year: 2021, category: 'Вебдизайн',
                  thumbnailUrl: 'assets/img/project1.svg',
                  description: 'Навчальний макет односторінкового сайту з навігацією, блоком послуг і контактною інформацією.' },
                { id: 2, title: 'Навчальна айдентика', year: 2022, category: 'Графічний дизайн',
                  thumbnailUrl: 'assets/img/project2.svg',
                  description: 'Добірка навчальних ескізів фірмового стилю: кольори, типографіка та композиція рекламних матеріалів.' },
                { id: 3, title: 'Макет каталогу', year: 2023, category: 'Вебдизайн',
                  thumbnailUrl: 'assets/img/project2.svg',
                  description: 'Макет каталогу з картками товарів і чіткою візуальною ієрархією для зручного перегляду на різних екранах.' },
                { id: 4, title: 'Афіша події', year: 2024, category: 'Графічний дизайн',
                  thumbnailUrl: 'assets/img/project3.svg',
                  description: 'Навчальна афіша культурної події з акцентом на назві, даті та місці проведення.' },
                { id: 5, title: 'Дизайн галереї', year: 2025, category: 'Вебдизайн',
                  thumbnailUrl: 'assets/img/project1.svg',
                  description: 'Адаптивна галерея для презентації візуальних робіт із мініатюрами та короткими описами.' },
                { id: 6, title: 'Макет портфоліо', year: 2026, category: 'Вебдизайн',
                  thumbnailUrl: 'assets/img/project3.svg',
                  description: 'Навчальне портфоліо з розділами про автора, прикладами робіт і формою додавання нової роботи.' }
            ],
            nextId: 7, selectedCategory: 'all', currentYear: new Date().getFullYear(),
            draft: { title: '', year: '', category: 'Вебдизайн' },
            formStatus: '', lastAction: '', albumId: 1, loadedAlbumId: null,
            photos: [], isLoading: false, albumError: ''
        };
    },
    computed: {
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
        onItemToggle({ title, expanded }) {
            // Подія дитини оновлює повідомлення у стані батьківського компонента.
            this.lastAction = `${expanded ? 'Розгорнуто' : 'Згорнуто'} опис роботи «${title}».`;
        },
        addProject() {
            const title = this.draft.title.trim();
            if (!title || this.yearError || this.draft.year === '') {
                this.formStatus = 'Перевірте назву та рік роботи.';
                return;
            }
            const category = this.draft.category;
            this.works.push({
                id: this.nextId++, title, year: Number(this.draft.year), category,
                thumbnailUrl: category === 'Вебдизайн' ? 'assets/img/project1.svg' : 'assets/img/project2.svg',
                description: `Навчальна робота «${title}» у категорії «${category}». Для мініатюри використано навчальний ескіз.`
            });
            this.draft = { title: '', year: '', category: 'Вебдизайн' };
            const hidden = this.selectedCategory !== 'all' && this.selectedCategory !== category;
            this.formStatus = `Додано роботу «${title}».${hidden ? ' Виберіть відповідну категорію або «Усі роботи».' : ''}`;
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
        console.log('Пашко Ростислав | ІП-53 | Практикум №10 | Варіант 2 | Vue 3');
        this.loadData();
    }
}).mount('#app');
