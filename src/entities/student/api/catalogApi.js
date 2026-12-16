import { API_BASE_URL } from '../../../shared/config/api.js';
import { apiClientJson } from '../../../shared/api/client.js';
import { pageItems } from './pagination.js';

export const getSpecialityById = (id) => apiClientJson(`speciality/${id}`, { method: 'GET' });

/**
 * GET /public/vitrina/home — лендинг без авторизации.
 * Не через apiClient: 401 не должен выкидывать с главной.
 * Бэкенд отдаёт только catalogVisible + publicProfileConsent.
 */
export const getPublicHomeVitrina = async () => {
    const response = await fetch(`${API_BASE_URL}public/vitrina/home`, {
        method: 'GET',
        credentials: 'include',
    });
    if (!response.ok) {
        const err = new Error(`vitrina/home failed: ${response.status}`);
        err.status = response.status;
        throw err;
    }
    let data = {};
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
        try {
            data = await response.json();
        } catch {
            data = {};
        }
    }
    return {
        students: Array.isArray(data?.students) ? data.students : [],
        projects: Array.isArray(data?.projects) ? data.projects : [],
    };
};

/**
 * Для главной / каталога: только видимые в каталоге.
 * Не требуем publicProfileConsent — иначе список часто пустой;
 * неодобренные обычно с catalogVisible=false и сюда не попадут.
 */
const CATALOG_CARD_FILTER = {
    catalogVisible: true,
};

export const getAllStudents = async () => {
    const pageSize = 200;
    const maxPages = 200;
    const byId = new Map();

    const cardOpts = { skipAuthRedirect: true };
    const first = await filterStudentCardsPage(
        CATALOG_CARD_FILTER,
        { page: 0, size: pageSize },
        cardOpts,
    );
    const totalPages = typeof first.totalPages === 'number' ? first.totalPages : 0;
    const pagesToFetch = Math.min(totalPages, maxPages);

    for (const s of first.data) {
        const key = s?.id != null ? String(s.id) : JSON.stringify(s);
        if (!byId.has(key)) byId.set(key, s);
    }

    for (let page = 1; page < pagesToFetch; page += 1) {
        const res = await filterStudentCardsPage(
            CATALOG_CARD_FILTER,
            { page, size: pageSize },
            cardOpts,
        );
        for (const s of res.data) {
            const key = s?.id != null ? String(s.id) : JSON.stringify(s);
            if (!byId.has(key)) byId.set(key, s);
        }
    }

    return Array.from(byId.values());
};

/**
 * POST /student/filter
 * В API pageable обязателен в query: ?page=0&size=200
 * Ответ: PageResponseStudentDTO { data, page, size, totalElements, totalPages }
 */
export const filterStudentsPage = async (filterReq = {}, pageable = { page: 0, size: 100 }) => {
    const page = typeof pageable.page === 'number' ? pageable.page : 0;
    const size = typeof pageable.size === 'number' ? pageable.size : 100;

    const resp = await apiClientJson(`student/filter?page=${page}&size=${size}`, {
        method: 'POST',
        body: JSON.stringify(filterReq),
    });

    return {
        data: Array.isArray(resp?.data) ? resp.data : [],
        page: typeof resp?.page === 'number' ? resp.page : page,
        size: typeof resp?.size === 'number' ? resp.size : size,
        totalElements: typeof resp?.totalElements === 'number' ? resp.totalElements : 0,
        totalPages: typeof resp?.totalPages === 'number' ? resp.totalPages : 0,
    };
};

/**
 * Back-compat: раньше filterStudents() возвращал просто массив.
 * Оставляем, но теперь использует правильный pageable в query.
 */
export const filterStudents = async (filterReq = {}) => {
    const pageRes = await filterStudentsPage(filterReq, { page: 0, size: 100 });
    return pageRes.data;
};

/**
 * POST /student/cardsFilter
 * Ответ: PageResponseStudentCardDTO { data, page, size, totalElements, totalPages }
 */
export const filterStudentCardsPage = async (
    filterReq = {},
    pageable = { page: 0, size: 100 },
    options = {},
) => {
    const page = typeof pageable.page === 'number' ? pageable.page : 0;
    const size = typeof pageable.size === 'number' ? pageable.size : 100;
    const resp = await apiClientJson(`student/cardsFilter?page=${page}&size=${size}`, {
        method: 'POST',
        body: JSON.stringify(filterReq),
        skipAuthRedirect: options.skipAuthRedirect === true,
    });

    return {
        data: Array.isArray(resp?.data) ? resp.data : [],
        page: typeof resp?.page === 'number' ? resp.page : page,
        size: typeof resp?.size === 'number' ? resp.size : size,
        totalElements: typeof resp?.totalElements === 'number' ? resp.totalElements : 0,
        totalPages: typeof resp?.totalPages === 'number' ? resp.totalPages : 0,
    };
};

/**
 * POST /public/students/cards — публичный каталог без JWT (permitAll).
 * Сервер всегда режет по publicProfileConsent=true и catalogVisible=true.
 * Нужен неодобренным студентам: /student/cardsFilter им отдаёт только себя.
 */
export const filterPublicStudentCardsPage = async (
    filterReq = {},
    pageable = { page: 0, size: 100 },
) => {
    const page = typeof pageable.page === 'number' ? pageable.page : 0;
    const size = typeof pageable.size === 'number' ? pageable.size : 100;
    const response = await fetch(
        `${API_BASE_URL}public/students/cards?page=${page}&size=${size}`,
        {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(filterReq ?? {}),
        },
    );
    if (!response.ok) {
        const err = new Error(`public/students/cards failed: ${response.status}`);
        err.status = response.status;
        throw err;
    }
    let resp = {};
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
        try {
            resp = await response.json();
        } catch {
            resp = {};
        }
    }
    return {
        data: Array.isArray(resp?.data) ? resp.data : pageItems(resp),
        page: typeof resp?.page === 'number' ? resp.page : page,
        size: typeof resp?.size === 'number' ? resp.size : size,
        totalElements: typeof resp?.totalElements === 'number' ? resp.totalElements : 0,
        totalPages: typeof resp?.totalPages === 'number' ? resp.totalPages : 0,
    };
};

/**
 * Получение всех специальностей с пагинацией.
 * Пробуем стандартный pageable endpoint, затем fallback без пагинации.
 */
export const getAllSpecialities = async () => {
    const pageSize = 200;
    const maxPages = 200;

    try {
        const byId = new Map();
        const first = await apiClientJson(`speciality/filter?page=0&size=${pageSize}`, {
            method: 'POST',
            body: JSON.stringify({})
        });

        const firstData = Array.isArray(first?.data) ? first.data : [];
        const totalPages = typeof first?.totalPages === 'number' ? first.totalPages : 1;
        const pagesToFetch = Math.min(totalPages, maxPages);

        for (const s of firstData) {
            if (s?.id != null) byId.set(String(s.id), s);
        }

        for (let page = 1; page < pagesToFetch; page += 1) {
            const res = await apiClientJson(`speciality/filter?page=${page}&size=${pageSize}`, {
                method: 'POST',
                body: JSON.stringify({})
            });
            const pageData = Array.isArray(res?.data) ? res.data : [];
            for (const s of pageData) {
                if (s?.id != null) byId.set(String(s.id), s);
            }
        }

        return Array.from(byId.values());
    } catch {
        const fallback = await apiClientJson('speciality', { method: 'GET' });
        if (Array.isArray(fallback)) return fallback;
        if (Array.isArray(fallback?.data)) return fallback.data;
        return [];
    }
};
