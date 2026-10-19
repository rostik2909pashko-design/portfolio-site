'use strict';

console.log('script.js підключено');
console.log('Пашко Ростислав | ІП-53 | Практикум №9 | Варіант 2');

const API_URL = 'https://jsonplaceholder.typicode.com/photos?albumId=1';
const ALBUMS_URL = 'https://jsonplaceholder.typicode.com/albums/';
const REQUEST_TIMEOUT_MS = 12000;

const currentYear = new Date().getFullYear();
const selectedCategory = 'Вебдизайн';

// Навчальні дані для перевірки різних категорій і граничних років.
const works = [
    { title: 'Навчальний лендинг', year: 2021, category: 'Вебдизайн',
      image: 'assets/img/project1.svg', alt: 'Ескіз навчального лендингу' },
    { title: 'Навчальна айдентика', year: 2022, category: 'Графічний дизайн',
      image: 'assets/img/project2.svg', alt: 'Ескіз навчальної айдентики' },
    { title: 'Макет каталогу', year: 2023, category: 'Вебдизайн',
      image: 'assets/img/project2.svg', alt: 'Ескіз каталогу' },
    { title: 'Афіша події', year: 2024, category: 'Графічний дизайн',
      image: 'assets/img/project3.svg', alt: 'Ескіз афіші події' },
    { title: 'Дизайн галереї', year: 2025, category: 'Вебдизайн',
      image: 'assets/img/project1.svg', alt: 'Ескіз дизайну галереї' },
    { title: 'Макет портфоліо', year: 2026, category: 'Вебдизайн',
      image: 'assets/img/project3.svg', alt: 'Ескіз портфоліо' }
];

const listContainer = document.querySelector('#gallery');
const projectsCount = document.querySelector('#projects-count');
const categoryFilter = document.querySelector('#category-filter');
const filterCount = document.querySelector('#filter-count');
const form = document.querySelector('#project-form');
const titleInput = document.querySelector('#project-title');
const yearInput = document.querySelector('#project-year');
const categoryInput = document.querySelector('#project-category');
const yearError = document.querySelector('#year-error');
const formStatus = document.querySelector('#form-status');
yearInput.max = String(currentYear);

// Видаляє першу статичну картку з HTML; решту прибере функція рендеру.
const placeholder = document.querySelector('#gallery article');
if (placeholder) placeholder.remove();

// Повертає true, якщо за умовою варіанта роботі не більше двох років.
const isRecent = year => (currentYear - year) <= 2;

// Виводить роботи обраної категорії та повертає кількість знайдених робіт.
function listWorksByCategory(items, category) {
    let count = 0;

    console.log(`Роботи категорії «${category}»:`);
    for (const work of items) {
        if (work.category === category) {
            console.log(`${work.title} | ${work.year} | ${work.category}`);
            count += 1;
        }
    }

    console.log(`Знайдено робіт: ${count}`);
    return count;
}

// Позначає роботи старші трьох років і повертає їхню кількість.
function classifyWorksByAge(items, referenceYear) {
    let olderCount = 0;

    console.log('Класифікація за віком:');
    for (const work of items) {
        const age = referenceYear - work.year;
        if (age > 3) {
            console.log(`${work.title} (${work.year}): старша 3 років`);
            olderCount += 1;
        } else {
            console.log(`${work.title} (${work.year}): не старша 3 років`);
        }
    }

    console.log(`Робіт старших 3 років: ${olderCount}`);
    return olderCount;
}

console.log(`Кількість робіт у масиві: ${works.length}`);
console.log(`Тип title: ${typeof works[0].title}`);
console.log(`Тип year: ${typeof works[0].year}`);
console.log(`Тип результату isRecent: ${typeof isRecent(works[0].year)}`);

listWorksByCategory(works, selectedCategory);
classifyWorksByAge(works, currentYear);

console.log('Перевірка стрілкової функції isRecent:');
for (const work of works) {
    console.log(`${work.title} (${work.year}): isRecent = ${isRecent(work.year)}`);
}

// Спільний рендер із практикуму 7: локальні роботи та адаптовані фото API.
function renderProjects(projects, container = listContainer) {
    container.querySelectorAll('article').forEach(card => card.remove());
    const fragment = document.createDocumentFragment();

    for (const project of projects) {
        const card = document.createElement('article');
        card.classList.add('project-card');
        const title = document.createElement('h3');
        title.textContent = project.title;
        const image = document.createElement('img');
        image.src = project.image;
        image.alt = project.alt;
        image.loading = 'lazy';
        card.append(title, image);

        if (project.id !== undefined) {
            card.dataset.photoId = String(project.id);
            image.width = 150;
            image.height = 150;
            const identifier = document.createElement('p');
            identifier.textContent = `ID: ${project.id}`;
            const imageError = document.createElement('p');
            imageError.classList.add('image-error');
            imageError.textContent = 'Мініатюра тимчасово недоступна.';
            imageError.hidden = true;
            image.addEventListener('error', () => {
                image.hidden = true;
                imageError.hidden = false;
            }, { once: true });
            card.append(identifier, imageError);
        } else {
            card.dataset.category = project.category;
            card.dataset.year = String(project.year);
            const year = document.createElement('p');
            year.textContent = `Рік: ${project.year}`;
            const category = document.createElement('p');
            category.textContent = project.category;
            card.append(year, category);
            if (isRecent(project.year)) {
                card.classList.add('recent');
                const badge = document.createElement('span');
                badge.classList.add('project-badge');
                badge.textContent = 'Нещодавня робота';
                card.append(badge);
            }
        }
        fragment.append(card);
    }
    container.append(fragment);
    if (container === listContainer) {
        projectsCount.textContent = `Кількість робіт: ${projects.length}`;
        applyCategoryFilter();
    }
}

renderProjects(works);
console.log(`DOM: ${listContainer.querySelectorAll('article').length} карток; recent: ${listContainer.querySelectorAll('.recent').length}`);

// Приховує картки інших категорій; усі записи залишаються в масиві та DOM.
function applyCategoryFilter() {
    const category = categoryFilter.value;
    let visibleCount = 0;
    for (const card of listContainer.querySelectorAll('article')) {
        const hidden = category !== 'all' && card.dataset.category !== category;
        card.classList.toggle('hidden', hidden);
        if (!hidden) visibleCount += 1;
    }
    filterCount.textContent = `Показано робіт: ${visibleCount}`;
}

// Подія change перемикає фільтр без повторного створення карток.
categoryFilter.addEventListener('change', applyCategoryFilter);

// Подія input відразу перевіряє, чи рік не перевищує поточний.
function validateYear() {
    const future = yearInput.value !== '' && Number(yearInput.value) > currentYear;
    const message = future ? `Рік не може бути в майбутньому. Максимум — ${currentYear}.` : '';
    yearInput.setCustomValidity(message);
    yearError.textContent = message;
    yearInput.setAttribute('aria-invalid', String(!yearInput.validity.valid));
}
yearInput.addEventListener('input', validateYear);

// Подія input відхиляє назву, яка складається лише з пробілів.
titleInput.addEventListener('input', () => {
    titleInput.setCustomValidity(titleInput.value !== '' && titleInput.value.trim() === ''
        ? 'Введіть назву роботи, а не лише пробіли.' : '');
});

// Подія submit додає коректний запис і оновлює галерею без перезавантаження.
form.addEventListener('submit', event => {
    event.preventDefault();
    validateYear();
    if (!form.reportValidity()) return;
    const title = titleInput.value.trim();
    const year = Number(yearInput.value);
    const category = categoryInput.value;
    const project = {
        title, year, category,
        image: category === 'Вебдизайн' ? 'assets/img/project1.svg' : 'assets/img/project2.svg',
        alt: `Навчальний ескіз роботи «${title}»`
    };
    works.push(project);
    renderProjects(works);
    form.reset();
    yearInput.setCustomValidity('');
    yearInput.removeAttribute('aria-invalid');
    yearError.textContent = '';
    const hidden = categoryFilter.value !== 'all' && categoryFilter.value !== category;
    formStatus.textContent = `Додано роботу «${title}».${hidden ? ' Щоб її побачити, виберіть її категорію або «Усі роботи».' : ''}`;
    console.log(`Додано: ${title} | ${year} | ${category}; усього робіт: ${works.length}`);
});


const albumForm = document.querySelector('#album-form');
const albumInput = document.querySelector('#album-id');
const refreshButton = document.querySelector('#refresh-album');
const apiGallery = document.querySelector('#api-gallery');
const albumStatus = document.querySelector('#album-status');
const albumError = document.querySelector('#album-error');
const albumSource = document.querySelector('#album-source');
let isLoading = false;

// Показує очікування та блокує повторне надсилання до завершення запиту.
function showLoading(loading) {
    isLoading = loading;
    refreshButton.disabled = loading;
    albumInput.disabled = loading;
    refreshButton.textContent = loading ? 'Завантаження…' : 'Оновити';
    apiGallery.setAttribute('aria-busy', String(loading));
    if (loading) albumStatus.textContent = 'Завантаження альбому…';
}

// Fetch вважає 404/500 відповіддю: перетворюємо неуспішний HTTP-статус на виняток.
function checkResponse(response) {
    if (!response.ok) {
        const error = new Error(`Сервер відповів кодом HTTP ${response.status}`);
        error.status = response.status;
        throw error;
    }
}

// API: https://jsonplaceholder.typicode.com/ — отримує альбом і рендерить його фото.
async function loadData() {
    if (isLoading || !albumForm.reportValidity()) return;
    const albumId = Number(albumInput.value);
    if (!Number.isSafeInteger(albumId) || albumId < 1) return;
    const photosUrl = new URL(API_URL);
    photosUrl.searchParams.set('albumId', String(albumId));
    albumSource.href = photosUrl.href;
    albumError.hidden = true;
    albumError.textContent = '';
    renderProjects([], apiGallery);
    showLoading(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
        // /photos?albumId=999999 дає 200 і []; ресурс /albums/999999 дає справжній 404.
        const albumResponse = await fetch(`${ALBUMS_URL}${albumId}`, { signal: controller.signal });
        checkResponse(albumResponse);
        const response = await fetch(photosUrl.href, { signal: controller.signal });
        checkResponse(response);
        const data = await response.json();
        console.log(`JSONPlaceholder: альбом ${albumId}`, data);
        if (!Array.isArray(data)) throw new Error('Очікувався масив фотографій');
        if (data.length === 0) {
            const error = new Error('API повернув порожній альбом');
            error.code = 'EMPTY_ALBUM';
            throw error;
        }
        const photos = data.map(photo => {
            if (!Number.isSafeInteger(photo.id) || typeof photo.title !== 'string' ||
                typeof photo.thumbnailUrl !== 'string' || new URL(photo.thumbnailUrl).protocol !== 'https:') {
                throw new Error('Некоректна структура фотографії');
            }
            return { id: photo.id, title: photo.title,
                image: photo.thumbnailUrl, alt: `Мініатюра: ${photo.title}` };
        });
        renderProjects(photos, apiGallery);
        albumStatus.textContent = `Альбом ${albumId} · Фотографій: ${photos.length}`;
    } catch (error) {
        const notFound = error.status === 404 || error.code === 'EMPTY_ALBUM';
        albumError.textContent = notFound ? 'Альбом не знайдено' :
            'Не вдалося завантажити альбом. Перевір з’єднання та натисни «Оновити».';
        albumError.hidden = false;
        albumStatus.textContent = 'Фотографій: 0';
        console.error('Помилка завантаження фотоальбому:', error);
    } finally {
        clearTimeout(timeoutId);
        showLoading(false);
    }
}

// Повторює запит для вибраного альбому без перезавантаження сторінки.
albumForm.addEventListener('submit', event => {
    event.preventDefault();
    loadData();
});
loadData();
