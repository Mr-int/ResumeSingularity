import { isAllowedProfileCity } from '../../../shared/config/campusCities.js';
import { toApiCourse } from '../lib/resumeCreatorUtils.js';

/** Тело PATCH профиля студента, собранное из текущих полей формы. */
export const buildProfilePatchBody = ({ source, profile, bio, legacyCity, cityNames }) => {
    const p = source?.profile || profile;
    const bioValue = source?.bio ?? bio;
    const cityLegacy = source?.legacyCity ?? legacyCity;
    const catalog = source?.cityNames ?? cityNames;
    const body = {};
    if (p.firstName?.trim()) body.firstName = p.firstName.trim();
    if (p.lastName?.trim()) body.lastName = p.lastName.trim();
    if (isAllowedProfileCity(p.city, cityLegacy, catalog)) {
        body.city = p.city.trim();
    }
    if (p.birthDate) body.birthDate = p.birthDate;
    if (p.course) body.course = toApiCourse(p.course);
    if (p.gender) body.gender = p.gender;
    body.busyness = p.busyness || 'FREE';
    if (p.specialityId != null && p.specialityId !== '') {
        body.specialityId = Number(p.specialityId);
    }
    if (bioValue?.trim()) body.bio = bioValue.trim();
    return body;
};

/** Снимок полей для сравнения: изменилось ли что-то с последнего сохранения. */
export const buildProfileAutosaveSnapshot = (data = {}) => JSON.stringify({
    profile: data.profile || {},
    bio: data.bio ?? '',
    hhLink: data.hhLink ?? '',
    selectedSkills: data.selectedSkills || [],
});
