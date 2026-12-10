import { getImageUrl } from '../config/api.js';

export {
    draftPayloadFromForm,
    emptyRequestForm,
    formFromRequest,
    fromApiDateTime,
    payloadFromForm,
    toApiDateTime,
    withImmediateStart,
} from '../utils/recruitmentForm.js';

export const REQUEST_STATUS = {
    DRAFT: 'Черновик',
    OPEN: 'Открыта',
    CLOSED: 'Закрыта',
    ARCHIVED: 'В архиве',
};

export const RESPONSE_STATUS = {
    PENDING: 'Ждёт решения',
    ACCEPTED: 'Принят',
    REJECTED: 'Отказ',
};

export const COOPERATION_FORMAT = {
    SEMESTER_PROJECT: 'Проект на семестр',
    SUMMER_PRACTICE: 'Летняя практика',
    INTERNSHIP: 'Стажировка',
    VACANCY: 'Вакансия',
    OTHER: 'Другое',
};

export const PAPERWORK = {
    SELF_EMPLOYED: 'СМЗ/ИП',
    LABOR_CODE: 'ТК РФ',
    OTHER: 'Другое',
};

export const ENGAGEMENT = {
    FULL_TIME: 'Фулл-тайм',
    PART_TIME: 'Парт-тайм',
    PROJECT_WORK: 'Проектная работа',
    OTHER: 'Другое',
};

export const WEEKLY_LOAD = {
    UP_TO_10: 'до 10 ч/нед',
    H10_TO_19: '10–19 ч/нед',
    H20_TO_39: '20–39 ч/нед',
    H40_PLUS: '40+ ч/нед',
};

const asArray = (value) => (Array.isArray(value) ? value : []);

export function labelOf(map, key, fallback = 'Не указано') {
    if (key == null || key === '') return fallback;
    return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : String(key);
}

/**
 * Имена справочника по ID. Неизвестные ID не выводим «как есть»,
 * чтобы в интерфейсе не появлялись сырые числовые идентификаторы.
 */
export function namesById(ids, options = []) {
    const byId = new Map();
    asArray(options).forEach((item) => {
        if (item?.id == null || !item?.name) return;
        byId.set(String(item.id), String(item.name));
    });

    const names = [];
    asArray(ids).forEach((id) => {
        if (id == null || id === '') return;
        const name = byId.get(String(id));
        if (name && !names.includes(name)) names.push(name);
    });

    return names.length ? names.join(', ') : '—';
}

export function projectImageSrc(image) {
    if (!image) return null;
    const normalizeImageUrl = (value) => {
        const path = String(value ?? '').trim();
        if (!path) return null;
        if (/^(?:https?:)?\/\//i.test(path) || /^(?:data|blob):/i.test(path)) return path;
        if (/^(?:.*\/)?(?:api\/)?(?:v\d+\/)?main\/photo\//i.test(path.replace(/^\/+/, ''))) {
            return getImageUrl(path);
        }
        return path.startsWith('/') ? path : getImageUrl(path);
    };

    if (typeof image === 'string') return normalizeImageUrl(image);
    if (image.imageUrl) return normalizeImageUrl(image.imageUrl);
    if (image.url) return normalizeImageUrl(image.url);
    if (image.src) return normalizeImageUrl(image.src);
    if (image.imagePath) return getImageUrl(image.imagePath);
    if (image.path) return getImageUrl(image.path);
    return null;
}

export function sortedImages(images) {
    return asArray(images)
        .filter((image) => (typeof image === 'string' && image.trim()) || (image && typeof image === 'object'))
        .slice()
        .sort((a, b) => {
            const first = Number.isFinite(Number(a.sortOrder)) ? Number(a.sortOrder) : 0;
            const second = Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : 0;
            return first - second;
        });
}

export function formatWhen(value) {
    if (!value) return 'без ограничения';
    const text = String(value);
    const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return '—';
    const [, year, month, day] = match;
    return `${day}.${month}.${year}`;
}

/**
 * Проверка владельца заявки перенесена в чистые правила 1.0.9.
 * Сравниваем только подтверждённое поле `recruiterId` с id карточки
 * (`GET /recruiter/me.id`). Неизвестный владелец прав управления не даёт.
 * `companyId` — id компании, `userId` — id пользователя; оба поля не подходят.
 */
export { OWNER_FIELDS } from '../utils/release109Logic.js';
export { belongsToCard as belongsToUser } from '../utils/release109Logic.js';
