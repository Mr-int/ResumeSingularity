import { mapCourseToApiEnum } from '../../../entities/student/index.js';

export const STUDENTS_PER_PAGE = 5;
export const MAX_VISIBLE_PAGES = 5;

export const buildStudentFilterReq = (filters) => {
    const req = {};
    const search = filters.searchQuery?.trim();
    const selectedCourses = Array.isArray(filters.course) ? filters.course : [];
    const apiCourses = selectedCourses.map(mapCourseToApiEnum).filter(Boolean);

    if (search) req.findString = search;
    if (apiCourses.length > 0) req.course = apiCourses;
    if (filters.adult) req.bornAfter = "2006-01-01";
    const selectedSpecialties = Array.isArray(filters.specialty) ? filters.specialty : [];
    const specialtyIds = selectedSpecialties
        .map((specialty) => Number(specialty?.id))
        .filter((id) => Number.isFinite(id));
    if (specialtyIds.length > 0) req.specialitiesIds = specialtyIds;

    const selectedCities = Array.isArray(filters.city) ? filters.city : [];
    const cityIds = selectedCities
        .map((city) => Number(city?.id))
        .filter((id) => Number.isInteger(id) && id > 0);
    if (cityIds.length > 0) req.cityIds = cityIds;

    return req;
};

export const fetchAllCardPages = async (fetchPage, filterData) => {
    const pageSize = 200;
    const maxPages = 200;
    const byId = new Map();
    const first = await fetchPage(filterData, { page: 0, size: pageSize });
    const totalPages = typeof first.totalPages === 'number' ? first.totalPages : 0;
    const pagesToFetch = Math.min(Math.max(totalPages, 1), maxPages);

    for (const s of first.data) {
        const key = s?.id != null ? String(s.id) : JSON.stringify(s);
        if (!byId.has(key)) byId.set(key, s);
    }

    for (let page = 1; page < pagesToFetch; page += 1) {
        const res = await fetchPage(filterData, { page, size: pageSize });
        for (const s of res.data) {
            const key = s?.id != null ? String(s.id) : JSON.stringify(s);
            if (!byId.has(key)) byId.set(key, s);
        }
    }

    return Array.from(byId.values());
};
