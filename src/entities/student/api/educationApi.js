import { apiClientJson } from '../../../shared/api/client.js';
import { pageItems, toPageResponse, withPageQuery } from './pagination.js';

export const getInstitutionById = (id) => apiClientJson(`institution/${id}`, { method: 'GET' });

export const getInstitutionsByStudentId = async (studentId) => {
    try {
        const data = await apiClientJson(withPageQuery('institution/filter'), {
            method: 'POST',
            body: JSON.stringify({ studentId }),
        });
        return pageItems(data);
    } catch {
        return [];
    }
};

/** POST /education/filter — справочник вузов. Тело FilterEducationReq, pageable в query. */
export const filterEducation = async (filterReq = {}, pageable = { page: 0, size: 100 }) => {
    const resp = await apiClientJson(withPageQuery('education/filter', pageable), {
        method: 'POST',
        body: JSON.stringify(filterReq),
    });
    return toPageResponse(resp, pageable);
};

export const getAllEducation = async () => {
    const pageRes = await filterEducation({}, { page: 0, size: 1000 });
    return pageRes.data;
};

/** POST /education — справочник (institution, additionalInfo, webUrl). */
export const createEducation = (body) =>
    apiClientJson('education', {
        method: 'POST',
        body: JSON.stringify(body),
        skipSessionClearOn403: true,
    });

const normalizeEducationWebUrl = (raw) => {
    const value = String(raw || '').trim();
    if (!value) return 'https://example.com';
    if (/^https?:\/\//i.test(value)) return value.slice(0, 255);
    return `https://${value}`.slice(0, 255);
};

const pickEducationId = (items, name) => {
    const trimmed = name.trim().toLowerCase();
    if (!trimmed || !Array.isArray(items)) return null;
    const exact = items.find(
        (item) => (item?.institution || '').trim().toLowerCase() === trimmed,
    );
    if (exact?.id != null) {
        const id = Number(exact.id);
        return Number.isFinite(id) && id > 0 ? id : null;
    }
    const partial = items.find((item) => {
        const label = (item?.institution || '').trim().toLowerCase();
        return label.includes(trimmed) || trimmed.includes(label);
    });
    if (partial?.id != null) {
        const id = Number(partial.id);
        return Number.isFinite(id) && id > 0 ? id : null;
    }
    return null;
};

/** Найти id образовательной организации в справочнике. */
export const findEducationIdByName = async (name) => {
    const trimmed = name?.trim();
    if (!trimmed) return null;
    try {
        const pageRes = await filterEducation({ institution: trimmed }, { page: 0, size: 50 });
        const items = Array.isArray(pageRes?.data) ? pageRes.data : [];
        return pickEducationId(items, trimmed);
    } catch {
        return null;
    }
};

/**
 * Нужен educationId > 0 для POST /institution (иначе бэкенд ищет id 0 → NOT_FOUND).
 * Сначала ищем в справочнике /education, при отсутствии пробуем POST /education.
 * options: { webUrl, additionalInfo } — для AddEducationReq.
 */
export const resolveEducationId = async (institutionName, existingId, localCatalog = [], options = {}) => {
    const fromEntry = Number(existingId);
    if (Number.isFinite(fromEntry) && fromEntry > 0) return fromEntry;

    const trimmed = institutionName?.trim() || '';
    if (!trimmed) {
        const err = new Error('Укажите образовательную организацию');
        err.status = 400;
        throw err;
    }

    const fromLocal = pickEducationId(localCatalog, trimmed);
    if (fromLocal) return fromLocal;

    const found = await findEducationIdByName(trimmed);
    if (found) return found;

    const additionalInfo = String(options.additionalInfo || '').trim().slice(0, 2000)
        || trimmed.slice(0, 2000)
        || 'Учебное заведение';

    try {
        const created = await createEducation({
            institution: trimmed.slice(0, 255),
            additionalInfo,
            webUrl: normalizeEducationWebUrl(options.webUrl),
        });
        const id = Number(created?.id);
        if (Number.isFinite(id) && id > 0) return id;
    } catch (e) {
        if (e?.status === 403) {
            const err = new Error(
                'Организация не найдена в справочнике. Выберите её из подсказок или попросите администратора добавить.',
            );
            err.status = 403;
            throw err;
        }
        throw e;
    }

    const err = new Error(
        'Не удалось определить организацию. Выберите её из списка.',
    );
    err.status = 400;
    throw err;
};

export const getEducationById = (id) => apiClientJson(`education/${id}`, { method: 'GET' });

/**
 * InstitutionDTO: { educationId, studentId, institution: InstitutionRes }.
 * Имя/сайт учреждения — из справочника GET /education/{educationId}.
 */
export const getEducationDetailsByStudentId = async (studentId) => {
    try {
        const educationList = await apiClientJson(withPageQuery('institution/filter'), {
            method: 'POST',
            body: JSON.stringify({ studentId }),
        });

        const educationArray = pageItems(educationList);

        const educationDetails = await Promise.all(
            educationArray.map(async (edu) => {
                if (!edu || typeof edu !== 'object') return null;
                try {
                    const institution = edu.institution && typeof edu.institution === 'object'
                        ? edu.institution
                        : {};
                    const educationIdRaw = edu.educationId ?? institution.educationId ?? null;
                    const educationIdNum = Number(educationIdRaw);
                    const educationId = Number.isFinite(educationIdNum) && educationIdNum > 0
                        ? educationIdNum
                        : null;
                    const recordIdRaw = institution.id ?? edu.id ?? null;
                    const recordIdNum = Number(recordIdRaw);
                    const recordId = Number.isFinite(recordIdNum) && recordIdNum > 0
                        ? recordIdNum
                        : null;

                    if (!educationId && !recordId) return null;

                    let details = null;
                    if (educationId) {
                        try {
                            details = await getEducationById(educationId);
                        } catch {
                            details = null;
                        }
                    }

                    const educationTypeRaw = (
                        institution.educationType
                        || edu.educationType
                        || 'STATE'
                    ).toString().toUpperCase();
                    const catalogInfo = String(details?.additionalInfo || '').trim();
                    const isPlaceholderInfo = !catalogInfo
                        || /^добавлено студентом$/i.test(catalogInfo)
                        || catalogInfo === String(details?.institution || '').trim();

                    return {
                        // id записи обучения студента (для PUT/DELETE /institution/{id})
                        id: recordId,
                        educationId,
                        institutionId: recordId,
                        institution: details?.institution || '',
                        webUrl: details?.webUrl || '',
                        startYear: institution.startYear ?? edu.startYear,
                        endYear: institution.endYear ?? edu.endYear,
                        educationType: educationTypeRaw === 'COURSE' ? 'COURSE' : 'STATE',
                        direction: institution.direction || edu.direction || '',
                        educationLevel: institution.educationLevel || edu.educationLevel || '',
                        additionalInfo: isPlaceholderInfo ? '' : catalogInfo,
                    };
                } catch {
                    return null;
                }
            }),
        );

        return educationDetails.filter((item) => item !== null);
    } catch {
        return [];
    }
};

export const getEducationByStudentId = async (studentId) => {
    try {
        const data = await apiClientJson(withPageQuery('institution/filter'), {
            method: 'POST',
            body: JSON.stringify({ studentId }),
        });
        return pageItems(data);
    } catch {
        return [];
    }
};

/** POST /institution — AddInstitutionReq (educationType: STATE|COURSE) → InstitutionDTO */
export const createInstitution = (body) =>
    apiClientJson('institution', {
        method: 'POST',
        body: JSON.stringify(body),
    });

export const updateInstitution = (id, body) =>
    apiClientJson(`institution/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
    });

export const deleteInstitution = (id) =>
    apiClientJson(`institution/${id}`, { method: 'DELETE' });
