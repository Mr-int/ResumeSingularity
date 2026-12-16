export const emptyPortfolioDraft = () => ({ name: '', description: '', link: '' });

export const skillEntityId = (item) => {
    if (item == null || typeof item !== 'object') return null;
    const raw = item.id ?? item.skillId;
    return raw != null ? raw : null;
};

export const toPersistableSkillIds = (ids) =>
    (Array.isArray(ids) ? ids : [])
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id) && id > 0);

export const pickExperienceId = (payload) => {
    if (payload == null || typeof payload !== 'object') return null;
    const candidates = [
        payload.id,
        payload.experienceId,
        payload.experience?.id,
        payload.data?.id,
        payload.data?.experience?.id,
    ];
    for (const raw of candidates) {
        if (raw == null || raw === '') continue;
        const num = Number(raw);
        if (Number.isFinite(num) && num > 0) return num;
        if (!String(raw).startsWith('exp-')) return raw;
    }
    return null;
};

export const isPersistedExperienceId = (id) => {
    if (id == null || id === '') return false;
    const num = Number(id);
    if (Number.isFinite(num)) return num > 0;
    return !String(id).startsWith('exp-');
};

/** id записи /institution (не путать с educationId из справочника /education). */
export const pickInstitutionId = (payload) => {
    if (payload == null || typeof payload !== 'object') return null;
    const candidates = [
        payload.institution?.id,
        payload.id,
        payload.institutionId,
        payload.data?.id,
        payload.data?.institution?.id,
    ];
    for (const raw of candidates) {
        if (raw == null || raw === '') continue;
        const num = Number(raw);
        if (Number.isFinite(num) && num > 0) return num;
    }
    return null;
};

export const isPersistedInstitutionId = (id) => {
    if (id == null || id === '') return false;
    const num = Number(id);
    return Number.isFinite(num) && num > 0;
};

/** InstitutionDTO из getEducationDetailsByStudentId → черновик EducationForm. */
export const educationEntryFromDetails = (item) => {
    const isCourse = String(item?.educationType || '').toUpperCase() === 'COURSE';
    const startYear = item?.startYear ?? '';
    const endYear = item?.endYear ?? '';
    return {
        id: pickInstitutionId(item),
        educationId: item?.educationId != null ? item.educationId : '',
        institutionName: item?.institution || '',
        direction: item?.direction || '',
        educationLevel: item?.educationLevel || '',
        startYear: startYear === null ? '' : String(startYear),
        endYear: endYear === null ? '' : String(endYear),
        educationKind: isCourse ? 'course' : 'gov',
        educationType: isCourse ? 'COURSE' : 'STATE',
        webUrl: item?.webUrl || '',
    };
};


export const dataUrlToFile = async (dataUrl, fileName = 'avatar.jpeg') => {
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    const type = blob.type || 'image/jpeg';
    const safeName = fileName.endsWith('.png') || fileName.endsWith('.jpg') || fileName.endsWith('.jpeg')
        ? fileName
        : `${fileName}.jpeg`;
    return new File([blob], safeName, { type });
};

export const toApiCourse = (course) => (course === 'NEW' ? 'FIFTH' : course);

