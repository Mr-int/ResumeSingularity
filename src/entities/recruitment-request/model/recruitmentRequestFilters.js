/**
 * Состояние фильтров экрана «Заявки партнёра».
 *
 * TODO (backend): Swagger-схема FilterRecruitmentRequestReq недоступна из
 * репозитория, поэтому точные имена/типы полей нужно подтвердить у бэкенда.
 * Список отправляемых полей зафиксирован в RECRUITMENT_REQUEST_FILTERS_TODO.md.
 * Пока используются имена из постановки задачи:
 * status, hasNewResponses, cityIds, specialityIds, companyIds, workFormats,
 * publishedFrom/publishedTo, createdFrom/createdTo,
 * responsesCountFrom/responsesCountTo, salaryFrom/salaryTo,
 * studentsNeededFrom/studentsNeededTo, sortBy/sortDirection.
 */

export const REQUEST_STATUS_TABS = [
    { id: '', label: 'Все' },
    { id: 'OPEN', label: 'Открытые' },
    { id: 'CLOSED', label: 'Закрытые' },
    { id: 'DRAFT', label: 'Черновики' },
];

export const NEW_RESPONSES_FILTERS = [
    { id: '', label: 'Все' },
    { id: 'true', label: 'Есть новые' },
    { id: 'false', label: 'Нет новых' },
];

export const WORK_FORMATS = {
    OFFICE: 'Офис',
    REMOTE: 'Удалённо',
    HYBRID: 'Гибрид',
};

export const WORK_FORMAT_OPTIONS = Object.entries(WORK_FORMATS).map(([id, label]) => ({ id, label }));

export const REQUEST_SORT_DEFINITIONS = {
    default: {
        label: 'По умолчанию',
        sortBy: '',
        sortDirection: '',
    },
    newest: {
        label: 'По дате публикации',
        sortBy: 'publishedFrom',
        sortDirection: 'DESC',
    },
    oldest: {
        label: 'По дате публикации (старые)',
        sortBy: 'publishedFrom',
        sortDirection: 'ASC',
    },
    responses: {
        label: 'По количеству откликов',
        sortBy: 'responsesCount',
        sortDirection: 'DESC',
    },
    title: {
        label: 'По названию (А–Я)',
        sortBy: 'title',
        sortDirection: 'ASC',
    },
    updated: {
        label: 'По дате изменения',
        sortBy: 'updatedAt',
        sortDirection: 'DESC',
    },
};

export const DEFAULT_REQUEST_SORT = 'default';

const STATUS_VALUES = ['OPEN', 'CLOSED', 'DRAFT'];
const API_STATUS_VALUES = ['DRAFT', 'OPEN', 'CLOSED', 'ARCHIVED'];
const SORT_FIELDS = ['title', 'publishedFrom', 'responsesCount', 'updatedAt'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const emptyRequestFilterValues = () => ({
    hasNewResponses: '',
    cityIds: [],
    specialityIds: [],
    companyIds: [],
    workFormats: [],
    publishedFrom: '',
    publishedTo: '',
    createdFrom: '',
    createdTo: '',
    responsesCountFrom: '',
    responsesCountTo: '',
    salaryFrom: '',
    salaryTo: '',
    studentsNeededFrom: '',
    studentsNeededTo: '',
});

const normalizeNumberText = (value) => String(value ?? '')
    .trim()
    .replace(/\s+/g, '')
    .replace(',', '.');

const parseNumericInput = (value, { integer = false, min = 0 } = {}) => {
    const raw = normalizeNumberText(value);
    if (!raw) return { empty: true, valid: true, value: null };
    const pattern = integer ? /^-?\d+$/ : /^-?\d+(?:\.\d+)?$/;
    if (!pattern.test(raw)) return { empty: false, valid: false, value: null };
    const number = Number(raw);
    if (!Number.isFinite(number) || number < min) {
        return { empty: false, valid: false, value: null };
    }
    return { empty: false, valid: true, value: number };
};

const parseDateValue = (value) => {
    const match = String(value ?? '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : '';
};

const toApiId = (value) => {
    if (value == null || value === '') return null;
    const text = String(value).trim();
    if (!text) return null;
    if (/^-?\d+$/.test(text)) {
        const number = Number(text);
        if (Number.isSafeInteger(number)) return number;
    }
    return text;
};

const parseListParam = (params, key) => {
    const result = [];
    params.getAll(key).forEach((entry) => {
        String(entry || '').split(',').forEach((part) => {
            const value = part.trim();
            if (value && !result.includes(value)) result.push(value);
        });
    });
    return result;
};

const parseHasNewResponses = (value) => {
    const normalized = String(value ?? '').trim().toLowerCase();
    if (normalized === 'true' || normalized === 'with_new' || normalized === '1') return 'true';
    if (normalized === 'false' || normalized === 'without_new' || normalized === '0') return 'false';
    return '';
};

const parseIntegerParam = (value, min) => {
    const parsed = parseNumericInput(value, { integer: true, min });
    return !parsed.empty && parsed.valid ? String(parsed.value) : '';
};

const parseNumberParam = (value) => {
    const parsed = parseNumericInput(value, { integer: false, min: 0 });
    if (parsed.empty || !parsed.valid) return '';
    return normalizeNumberText(value);
};

const parseSortValue = (sortBy, sortDirection) => {
    const field = String(sortBy ?? '').trim();
    if (!field) return DEFAULT_REQUEST_SORT;
    const direction = String(sortDirection ?? '').trim().toUpperCase();
    if (field === 'title') return 'title';
    if (field === 'publishedFrom') return direction === 'ASC' ? 'oldest' : 'newest';
    if (field === 'responsesCount') return 'responses';
    if (field === 'updatedAt') return 'updated';
    return DEFAULT_REQUEST_SORT;
};

/** Разбирает URL query-параметры экрана заявок в каноническое состояние. */
export const parseRequestListState = (searchParams) => {
    const params = searchParams instanceof URLSearchParams
        ? searchParams
        : new URLSearchParams(searchParams || '');

    const statusRaw = String(params.get('status') || '').trim().toUpperCase();
    const status = STATUS_VALUES.includes(statusRaw) ? statusRaw : '';
    const tab = String(params.get('tab') || '').trim().toLowerCase() === 'responses'
        ? 'responses'
        : 'requests';

    const filters = {
        ...emptyRequestFilterValues(),
        hasNewResponses: parseHasNewResponses(params.get('hasNewResponses')),
        cityIds: parseListParam(params, 'cityIds'),
        specialityIds: parseListParam(params, 'specialityIds'),
        companyIds: parseListParam(params, 'companyIds'),
        workFormats: parseListParam(params, 'workFormats')
            .map((item) => item.toUpperCase())
            .filter((item, index, array) => WORK_FORMATS[item] && array.indexOf(item) === index),
        publishedFrom: parseDateValue(params.get('publishedFrom')),
        publishedTo: parseDateValue(params.get('publishedTo')),
        createdFrom: parseDateValue(params.get('createdFrom')),
        createdTo: parseDateValue(params.get('createdTo')),
        responsesCountFrom: parseIntegerParam(params.get('responsesCountFrom'), 0),
        responsesCountTo: parseIntegerParam(params.get('responsesCountTo'), 0),
        salaryFrom: parseNumberParam(params.get('salaryFrom')),
        salaryTo: parseNumberParam(params.get('salaryTo')),
        studentsNeededFrom: parseIntegerParam(params.get('studentsNeededFrom'), 1),
        studentsNeededTo: parseIntegerParam(params.get('studentsNeededTo'), 1),
    };

    if (status === 'DRAFT') {
        filters.publishedFrom = '';
        filters.publishedTo = '';
    }

    const pageRaw = Number.parseInt(params.get('page') || '1', 10);
    const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;

    return {
        tab,
        status,
        filters,
        sortValue: parseSortValue(params.get('sortBy'), params.get('sortDirection')),
        page,
    };
};

/** Собирает URL query-параметры из состояния экрана заявок. */
export const serializeRequestListState = ({
    tab = 'requests',
    status = '',
    filters = emptyRequestFilterValues(),
    sortValue = DEFAULT_REQUEST_SORT,
    page = 1,
} = {}) => {
    const params = new URLSearchParams();
    const safeFilters = filters || emptyRequestFilterValues();
    const statusValue = STATUS_VALUES.includes(String(status || '').toUpperCase())
        ? String(status).toUpperCase()
        : '';

    if (tab === 'responses') params.set('tab', 'responses');
    if (statusValue) params.set('status', statusValue);

    if (safeFilters.hasNewResponses === 'true' || safeFilters.hasNewResponses === 'false') {
        params.set('hasNewResponses', safeFilters.hasNewResponses);
    }

    [
        ['cityIds', safeFilters.cityIds],
        ['specialityIds', safeFilters.specialityIds],
        ['companyIds', safeFilters.companyIds],
    ].forEach(([key, ids]) => {
        (Array.isArray(ids) ? ids : []).forEach((id) => {
            const value = String(id ?? '').trim();
            if (value) params.append(key, value);
        });
    });

    (Array.isArray(safeFilters.workFormats) ? safeFilters.workFormats : []).forEach((format) => {
        const value = String(format || '').toUpperCase();
        if (WORK_FORMATS[value]) params.append('workFormats', value);
    });

    if (statusValue !== 'DRAFT') {
        const publishedFrom = parseDateValue(safeFilters.publishedFrom);
        const publishedTo = parseDateValue(safeFilters.publishedTo);
        if (publishedFrom) params.set('publishedFrom', publishedFrom);
        if (publishedTo) params.set('publishedTo', publishedTo);
    }

    const createdFrom = parseDateValue(safeFilters.createdFrom);
    const createdTo = parseDateValue(safeFilters.createdTo);
    if (createdFrom) params.set('createdFrom', createdFrom);
    if (createdTo) params.set('createdTo', createdTo);

    const numberFields = [
        ['responsesCountFrom', { integer: true, min: 0 }],
        ['responsesCountTo', { integer: true, min: 0 }],
        ['salaryFrom', { integer: false, min: 0 }],
        ['salaryTo', { integer: false, min: 0 }],
        ['studentsNeededFrom', { integer: true, min: 1 }],
        ['studentsNeededTo', { integer: true, min: 1 }],
    ];
    numberFields.forEach(([key, options]) => {
        const raw = normalizeNumberText(safeFilters[key]);
        if (!raw) return;
        const parsed = parseNumericInput(raw, options);
        if (!parsed.empty && parsed.valid) params.set(key, raw);
    });

    const sort = REQUEST_SORT_DEFINITIONS[sortValue] || REQUEST_SORT_DEFINITIONS[DEFAULT_REQUEST_SORT];
    if (sort.sortBy) {
        params.set('sortBy', sort.sortBy);
        params.set('sortDirection', sort.sortDirection);
    }

    const pageNumber = Number(page);
    if (Number.isInteger(pageNumber) && pageNumber > 1) params.set('page', String(pageNumber));

    return params;
};

/** Преобразует UI-состояние в плоские поля для POST /recruitment-requests/filter. */
export const toRequestFilterCriteria = ({
    status = '',
    filters = emptyRequestFilterValues(),
    sortValue = DEFAULT_REQUEST_SORT,
} = {}) => {
    const safeFilters = filters || emptyRequestFilterValues();
    const statusValue = STATUS_VALUES.includes(String(status || '').toUpperCase())
        ? String(status).toUpperCase()
        : '';
    const criteria = {};

    if (statusValue) criteria.status = statusValue;
    if (safeFilters.hasNewResponses === 'true') criteria.hasNewResponses = true;
    if (safeFilters.hasNewResponses === 'false') criteria.hasNewResponses = false;

    [['cityIds', safeFilters.cityIds], ['specialityIds', safeFilters.specialityIds], ['companyIds', safeFilters.companyIds]]
        .forEach(([key, ids]) => {
            if (Array.isArray(ids) && ids.length) {
                criteria[key] = ids.map(toApiId).filter((id) => id != null);
            }
        });

    if (Array.isArray(safeFilters.workFormats) && safeFilters.workFormats.length) {
        const formats = safeFilters.workFormats
            .map((item) => String(item || '').toUpperCase())
            .filter((item) => WORK_FORMATS[item]);
        if (formats.length) criteria.workFormats = [...new Set(formats)];
    }

    if (statusValue !== 'DRAFT') {
        const publishedFrom = parseDateValue(safeFilters.publishedFrom);
        const publishedTo = parseDateValue(safeFilters.publishedTo);
        if (publishedFrom) criteria.publishedFrom = publishedFrom;
        if (publishedTo) criteria.publishedTo = publishedTo;
    }

    const createdFrom = parseDateValue(safeFilters.createdFrom);
    const createdTo = parseDateValue(safeFilters.createdTo);
    if (createdFrom) criteria.createdFrom = createdFrom;
    if (createdTo) criteria.createdTo = createdTo;

    const numberFields = [
        ['responsesCountFrom', { integer: true, min: 0 }],
        ['responsesCountTo', { integer: true, min: 0 }],
        ['salaryFrom', { integer: false, min: 0 }],
        ['salaryTo', { integer: false, min: 0 }],
        ['studentsNeededFrom', { integer: true, min: 1 }],
        ['studentsNeededTo', { integer: true, min: 1 }],
    ];
    numberFields.forEach(([key, options]) => {
        const parsed = parseNumericInput(safeFilters[key], options);
        if (!parsed.empty && parsed.valid) criteria[key] = parsed.value;
    });

    const sort = REQUEST_SORT_DEFINITIONS[sortValue] || REQUEST_SORT_DEFINITIONS[DEFAULT_REQUEST_SORT];
    if (sort.sortBy) {
        criteria.sortBy = sort.sortBy;
        criteria.sortDirection = sort.sortDirection;
    }

    return criteria;
};

/** Очищает и валидирует тело запроса POST /recruitment-requests/filter. */
export const buildRecruitmentFilterRequest = (criteria = {}) => {
    const body = {};
    const statusValue = String(criteria.status || '').toUpperCase();
    if (API_STATUS_VALUES.includes(statusValue)) body.status = statusValue;

    if (typeof criteria.hasNewResponses === 'boolean') {
        body.hasNewResponses = criteria.hasNewResponses;
    }

    ['cityIds', 'specialityIds', 'companyIds'].forEach((key) => {
        if (!Array.isArray(criteria[key])) return;
        const ids = [...new Set(criteria[key].map(toApiId).filter((id) => id != null))];
        if (ids.length) body[key] = ids;
    });

    if (Array.isArray(criteria.workFormats)) {
        const formats = [...new Set(
            criteria.workFormats
                .map((item) => String(item || '').toUpperCase())
                .filter((item) => WORK_FORMATS[item]),
        )];
        if (formats.length) body.workFormats = formats;
    }

    ['publishedFrom', 'publishedTo', 'createdFrom', 'createdTo'].forEach((key) => {
        const value = String(criteria[key] ?? '').trim();
        if (DATE_RE.test(value)) body[key] = value;
    });

    const addNumber = (key, options) => {
        const raw = criteria[key];
        if (raw == null || raw === '') return;
        const parsed = parseNumericInput(raw, options);
        if (!parsed.empty && parsed.valid) body[key] = parsed.value;
    };
    addNumber('responsesCountFrom', { integer: true, min: 0 });
    addNumber('responsesCountTo', { integer: true, min: 0 });
    addNumber('salaryFrom', { integer: false, min: 0 });
    addNumber('salaryTo', { integer: false, min: 0 });
    addNumber('studentsNeededFrom', { integer: true, min: 1 });
    addNumber('studentsNeededTo', { integer: true, min: 1 });

    const sortBy = String(criteria.sortBy ?? '').trim();
    if (sortBy && SORT_FIELDS.includes(sortBy)) {
        body.sortBy = sortBy;
        body.sortDirection = String(criteria.sortDirection || '').toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
    }

    return body;
};

/** Валидирует диапазоны и числовые ограничения панели фильтров. */
export const validateRequestFilters = (filters = {}) => {
    const errors = {};

    const validateNumberRange = (fromKey, toKey, { integer, min, invalidMessage, rangeMessage = 'Минимум больше максимума' }) => {
        const from = parseNumericInput(filters[fromKey], { integer, min });
        const to = parseNumericInput(filters[toKey], { integer, min });
        if (!from.empty && !from.valid) errors[fromKey] = invalidMessage;
        if (!to.empty && !to.valid) errors[toKey] = invalidMessage;
        if (!from.empty && from.valid && !to.empty && to.valid && from.value > to.value) {
            errors[toKey] = rangeMessage;
        }
    };

    const validateDateRange = (fromKey, toKey) => {
        const fromRaw = String(filters[fromKey] ?? '').trim();
        const toRaw = String(filters[toKey] ?? '').trim();
        const from = parseDateValue(fromRaw);
        const to = parseDateValue(toRaw);
        if (fromRaw && !from) errors[fromKey] = 'Укажите корректную дату';
        if (toRaw && !to) errors[toKey] = 'Укажите корректную дату';
        if (from && to && from > to) errors[toKey] = 'Дата начала позже даты окончания';
    };

    validateDateRange('publishedFrom', 'publishedTo');
    validateDateRange('createdFrom', 'createdTo');
    validateNumberRange('responsesCountFrom', 'responsesCountTo', {
        integer: true,
        min: 0,
        invalidMessage: 'Введите целое число от 0',
    });
    validateNumberRange('salaryFrom', 'salaryTo', {
        integer: false,
        min: 0,
        invalidMessage: 'Введите число от 0',
    });
    validateNumberRange('studentsNeededFrom', 'studentsNeededTo', {
        integer: true,
        min: 1,
        invalidMessage: 'Введите целое число от 1',
    });

    return errors;
};

export const hasRequestFilterErrors = (filters = {}) => (
    Object.keys(validateRequestFilters(filters)).length > 0
);

const hasArrayValue = (value) => Array.isArray(value) && value.length > 0;
const hasAnyValue = (...values) => values.some((value) => String(value ?? '').trim() !== '');

export const countActiveRequestFilters = (filters = {}) => {
    const safe = filters || {};
    let count = 0;
    if (safe.hasNewResponses === 'true' || safe.hasNewResponses === 'false') count += 1;
    if (hasArrayValue(safe.cityIds)) count += 1;
    if (hasArrayValue(safe.specialityIds)) count += 1;
    if (hasArrayValue(safe.companyIds)) count += 1;
    if (hasArrayValue(safe.workFormats)) count += 1;
    if (hasAnyValue(safe.publishedFrom, safe.publishedTo)) count += 1;
    if (hasAnyValue(safe.createdFrom, safe.createdTo)) count += 1;
    if (hasAnyValue(safe.responsesCountFrom, safe.responsesCountTo)) count += 1;
    if (hasAnyValue(safe.salaryFrom, safe.salaryTo)) count += 1;
    if (hasAnyValue(safe.studentsNeededFrom, safe.studentsNeededTo)) count += 1;
    return count;
};

const formatDateRu = (value) => {
    const iso = parseDateValue(value);
    if (!iso) return '';
    return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
};

const formatDateRange = (from, to) => {
    const start = formatDateRu(from);
    const end = formatDateRu(to);
    if (start && end) return start === end ? start : `${start} — ${end}`;
    if (start) return `с ${start}`;
    if (end) return `по ${end}`;
    return '';
};

const formatNumberRange = (from, to, suffix = '') => {
    const start = String(from ?? '').trim();
    const end = String(to ?? '').trim();
    if (start && end) return `${start} — ${end}${suffix}`;
    if (start) return `от ${start}${suffix}`;
    if (end) return `до ${end}${suffix}`;
    return '';
};

const namesForIds = (ids, options = []) => {
    if (!hasArrayValue(ids)) return '';
    const byId = new Map(
        (Array.isArray(options) ? options : [])
            .filter((item) => item?.id != null)
            .map((item) => [String(item.id), String(item.name || item.title || '')]),
    );
    const names = ids
        .map((id) => byId.get(String(id)))
        .filter(Boolean);
    return names.length ? names.join(', ') : `Выбрано: ${ids.length}`;
};

/** Строит чипсы активных применённых фильтров. */
export const buildActiveRequestFilterChips = (
    filters = {},
    { cities = [], specialities = [], companies = [] } = {},
) => {
    const safe = { ...emptyRequestFilterValues(), ...(filters || {}) };
    const chips = [];
    const addChip = (key, label, value) => {
        if (!value) return;
        chips.push({ key, label, value, text: `${label}: ${value}` });
    };

    if (safe.hasNewResponses === 'true' || safe.hasNewResponses === 'false') {
        const option = NEW_RESPONSES_FILTERS.find((item) => item.id === safe.hasNewResponses);
        addChip('hasNewResponses', 'Новые отклики', option?.label || '');
    }

    addChip('cityIds', 'Город', namesForIds(safe.cityIds, cities));
    addChip('specialityIds', 'Специальность', namesForIds(safe.specialityIds, specialities));
    addChip('companyIds', 'Компания', namesForIds(safe.companyIds, companies));

    if (hasArrayValue(safe.workFormats)) {
        const labels = safe.workFormats
            .map((format) => WORK_FORMATS[String(format || '').toUpperCase()])
            .filter(Boolean);
        if (labels.length) addChip('workFormats', 'Формат работы', labels.join(', '));
    }

    addChip('published', 'Дата публикации', formatDateRange(safe.publishedFrom, safe.publishedTo));
    addChip('created', 'Дата создания', formatDateRange(safe.createdFrom, safe.createdTo));
    addChip(
        'responsesCount',
        'Количество откликов',
        formatNumberRange(safe.responsesCountFrom, safe.responsesCountTo),
    );
    addChip(
        'salary',
        'Зарплата',
        formatNumberRange(safe.salaryFrom, safe.salaryTo, ' ₽'),
    );
    addChip(
        'studentsNeeded',
        'Количество мест',
        formatNumberRange(safe.studentsNeededFrom, safe.studentsNeededTo),
    );

    return chips;
};

/** Удаляет одну группу фильтров по ключу чипса. */
export const removeRequestFilterChip = (filters = {}, chipKey = '') => {
    const next = {
        ...emptyRequestFilterValues(),
        ...(filters || {}),
        cityIds: [...(filters?.cityIds || [])],
        specialityIds: [...(filters?.specialityIds || [])],
        companyIds: [...(filters?.companyIds || [])],
        workFormats: [...(filters?.workFormats || [])],
    };

    switch (chipKey) {
    case 'hasNewResponses':
        next.hasNewResponses = '';
        break;
    case 'cityIds':
        next.cityIds = [];
        break;
    case 'specialityIds':
        next.specialityIds = [];
        break;
    case 'companyIds':
        next.companyIds = [];
        break;
    case 'workFormats':
        next.workFormats = [];
        break;
    case 'published':
        next.publishedFrom = '';
        next.publishedTo = '';
        break;
    case 'created':
        next.createdFrom = '';
        next.createdTo = '';
        break;
    case 'responsesCount':
        next.responsesCountFrom = '';
        next.responsesCountTo = '';
        break;
    case 'salary':
        next.salaryFrom = '';
        next.salaryTo = '';
        break;
    case 'studentsNeeded':
        next.studentsNeededFrom = '';
        next.studentsNeededTo = '';
        break;
    default:
        return next;
    }

    return next;
};
