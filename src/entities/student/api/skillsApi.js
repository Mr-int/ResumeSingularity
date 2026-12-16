import { apiClientJson } from '../../../shared/api/client.js';
import { toPageResponse, withPageQuery } from './pagination.js';

export const getSkillById = (id) => apiClientJson(`skill/${id}`, { method: 'GET' });

export const getSkillsByStudentId = async (studentId) => {
    try {
        const data = await apiClientJson(`student/${studentId}`, { method: 'GET' });
        return Array.isArray(data?.skills) ? data.skills : [];
    } catch {
        return [];
    }
};

/** POST /skill/filter — справочник навыков. FilterSkillReq: { name }. */
export const filterSkills = async (filterReq = {}, pageable = { page: 0, size: 200 }) => {
    const resp = await apiClientJson(withPageQuery('skill/filter', pageable), {
        method: 'POST',
        body: JSON.stringify(filterReq ?? {}),
    });
    return toPageResponse(resp, pageable);
};

/** Весь справочник навыков (несколько страниц при необходимости). */
export const getAllSkills = async () => {
    const pageSize = 200;
    const maxPages = 20;
    const byId = new Map();

    try {
        const first = await filterSkills({}, { page: 0, size: pageSize });
        (Array.isArray(first?.data) ? first.data : []).forEach((skill) => {
            if (skill?.id == null) return;
            byId.set(String(skill.id), skill);
        });

        const totalPages = Math.min(
            typeof first?.totalPages === 'number' && first.totalPages > 0 ? first.totalPages : 1,
            maxPages,
        );

        for (let page = 1; page < totalPages; page += 1) {
            const next = await filterSkills({}, { page, size: pageSize });
            (Array.isArray(next?.data) ? next.data : []).forEach((skill) => {
                if (skill?.id == null) return;
                byId.set(String(skill.id), skill);
            });
        }
    } catch {
        /* пустой каталог — UI покажет выбранные */
    }

    return [...byId.values()];
};
