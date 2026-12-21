export const REQUEST_STATUS = {
    DRAFT: 'Черновик',
    OPEN: 'Открыта',
    CLOSED: 'Закрыта',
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

export const PAY_PERIOD = {
    HOUR: 'В час',
    DAY: 'В день',
    MONTH: 'В месяц',
    PROJECT: 'За проект',
};

export const SALARY_TAX = {
    GROSS: 'До вычета налогов',
    NET: 'На руки',
};

/** Оплата за проект допускается только в проектном формате сотрудничества. */
export const PROJECT_COOPERATION_FORMAT = 'SEMESTER_PROJECT';

export const isProjectCooperationFormat = (value) =>
    String(value ?? '').trim() === PROJECT_COOPERATION_FORMAT;

export function labelOf(map, key, fallback = 'Не указано') {
    if (key == null || key === '') return fallback;
    return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : String(key);
}

/**
 * Имена справочника по ID. Неизвестные ID не выводим «как есть»,
 * чтобы в интерфейсе не появлялись сырые числовые идентификаторы.
 */
export function namesById(ids, options = []) {
    const asArray = (value) => (Array.isArray(value) ? value : []);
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

export function formatWhen(value) {
    if (!value) return 'без ограничения';
    const text = String(value);
    const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return '—';
    const [, year, month, day] = match;
    return `${day}.${month}.${year}`;
}
