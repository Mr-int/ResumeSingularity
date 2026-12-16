import { apiClientJson } from '../../../shared/api/client.js';
import { unpackExperienceAdditionalInfo } from '../../../shared/lib/experienceWebUrl.js';
import { getCompanyById } from './companiesApi.js';
import { pageItems, withPageQuery } from './pagination.js';

export const getExperienceById = (id) => apiClientJson(`experience/${id}`, { method: 'GET' });

export const getExperienceByStudentId = async (studentId) => {
    try {
        const data = await apiClientJson(withPageQuery('experience/filter'), {
            method: 'POST',
            body: JSON.stringify({ studentId }),
        });
        return pageItems(data);
    } catch {
        return [];
    }
};

const resolveCompanyMeta = async (experienceList) => {
    const companyIds = [
        ...new Set(
            experienceList
                .map((item) => item?.companyId)
                .filter((id) => id != null && id !== 0)
        ),
    ];

    const companyMetaById = new Map();

    await Promise.all(
        companyIds.map(async (companyId) => {
            try {
                const company = await getCompanyById(companyId);
                companyMetaById.set(companyId, {
                    name: (company?.name || '').toString().trim(),
                    webUrl: (company?.webUrl || company?.link || company?.url || '').toString().trim(),
                });
            } catch {
                companyMetaById.set(companyId, { name: '', webUrl: '' });
            }
        })
    );

    return companyMetaById;
};

export const getExperienceDetailsByStudentId = async (studentId) => {
    try {
        const experienceList = await getExperienceByStudentId(studentId);
        if (!Array.isArray(experienceList) || experienceList.length === 0) {
            return [];
        }

        const companyMetaById = await resolveCompanyMeta(experienceList);

        return experienceList
            .map((item) => {
                if (!item || typeof item !== 'object') {
                    return null;
                }

                const experience = item.experience || {};
                const companyId = item.companyId;
                const endDateRaw = experience.endDate ?? item.endDate ?? '';
                const endDate = endDateRaw
                    ? String(endDateRaw)
                    : (experience.current || item.current ? 'по настоящее время' : '');
                const companyMeta = companyId != null && companyId !== 0
                    ? (companyMetaById.get(companyId) || { name: '', webUrl: '' })
                    : { name: '', webUrl: '' };

                const rawId = item.id ?? experience.id ?? item.experienceId ?? null;
                const numericId = Number(rawId);
                const id = Number.isFinite(numericId) && numericId > 0
                    ? numericId
                    : (rawId != null && String(rawId).trim() && !String(rawId).startsWith('exp-')
                        ? rawId
                        : null);

                const packedInfo = unpackExperienceAdditionalInfo(
                    experience.additionalInfo || item.additionalInfo || '',
                );
                const webUrl = (
                    experience.webUrl
                    || item.webUrl
                    || experience.companyUrl
                    || item.companyUrl
                    || experience.link
                    || item.link
                    || packedInfo.webUrl
                    || companyMeta.webUrl
                    || ''
                ).toString().trim();

                const experienceTypeRaw = (
                    experience.experienceType
                    || item.experienceType
                    || experience.type
                    || item.type
                    || 'WORK'
                ).toString().toUpperCase();
                const experienceType = experienceTypeRaw === 'PROJECT' ? 'PROJECT' : 'WORK';

                return {
                    id,
                    companyId,
                    position: (experience.position || item.position || '').toString().trim(),
                    company: companyMeta.name,
                    description: packedInfo.description,
                    webUrl: webUrl || (item.companyWebsite || '').toString().trim(),
                    startDate: experience.startDate || item.startDate || '',
                    endDate,
                    current: Boolean(experience.current || item.current || !endDateRaw),
                    experienceType,
                    activityKind: experienceType === 'PROJECT' ? 'project' : 'work',
                };
            })
            .filter((item) => item !== null);
    } catch {
        return [];
    }
};

export const getAllExperience = async () => {
    const data = await apiClientJson(withPageQuery('experience/filter', { page: 0, size: 1000 }), {
        method: 'POST',
        body: JSON.stringify({}),
    });
    return pageItems(data);
};

/** POST /experience — AddExperienceReq → ExperienceDTO */
export const createExperience = (body) =>
    apiClientJson('experience', {
        method: 'POST',
        body: JSON.stringify(body),
    });

export const updateExperience = (id, body) =>
    apiClientJson(`experience/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
    });

export const deleteExperience = (id) =>
    apiClientJson(`experience/${id}`, { method: 'DELETE' });
