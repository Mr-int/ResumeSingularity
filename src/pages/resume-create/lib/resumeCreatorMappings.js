import { normalizePortfolioItem } from '../../../shared/lib/portfolio.js';
import {
    educationEntryFromDetails,
    isPersistedExperienceId,
    isPersistedInstitutionId,
    pickExperienceId,
    skillEntityId,
} from './resumeCreatorUtils.js';

export const profileFromMe = (me) => {
    const resolvedSpecialityId = me.specialityId
        ?? me.speciality?.id
        ?? null;
    return {
        firstName: me.firstName || '',
        lastName: me.lastName || '',
        city: me.city || '',
        birthDate: me.birthDate || '',
        course: me.course === 'NEW' ? 'FIFTH' : (me.course || ''),
        gender: me.gender || '',
        specialityId: resolvedSpecialityId,
        busyness: me.busyness || 'FREE',
    };
};

export const experiencesFromDetails = (experienceDetails) => (
    Array.isArray(experienceDetails)
        ? experienceDetails
            .map((item) => ({
                id: pickExperienceId(item),
                companyId: item.companyId,
                companyName: item.company || '',
                companyUrl: item.webUrl || item.companyUrl || '',
                position: item.position || '',
                startDate: item.startDate || '',
                endDate: item.current || item.endDate === 'по настоящее время'
                    ? ''
                    : (item.endDate || ''),
                additionalInfo: item.description || '',
                experienceType: item.experienceType === 'PROJECT' ? 'PROJECT' : 'WORK',
                activityKind: item.activityKind === 'project' || item.experienceType === 'PROJECT'
                    ? 'project'
                    : 'work',
            }))
            .filter((item) => isPersistedExperienceId(item.id))
        : []
);

export const educationsFromDetails = (educationDetails) => (
    Array.isArray(educationDetails)
        ? educationDetails
            .map(educationEntryFromDetails)
            .filter((item) => isPersistedInstitutionId(item.id))
        : []
);

export const portfoliosFromServer = (portfolio) => (
    (Array.isArray(portfolio) ? portfolio : [])
        .map(normalizePortfolioItem)
        .filter((item) => item.name || item.link || item.description)
);

export const mergeSkillsCatalog = (apiSkills, meSkills) => {
    const catalogById = new Map();
    [...apiSkills, ...meSkills].forEach((skill) => {
        const id = skillEntityId(skill);
        if (id == null) return;
        if (!catalogById.has(String(id))) catalogById.set(String(id), skill);
    });
    return [...catalogById.values()];
};
