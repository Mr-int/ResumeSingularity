export const normalizeEducationType = (value) =>
    String(value || '').toUpperCase() === 'COURSE' ? 'COURSE' : 'STATE';

export const specialtyLabel = (student) => {
    if (!student) return '';
    if (typeof student.speciality === 'string') return student.speciality;
    if (student.speciality?.name) return student.speciality.name;
    return student.profession || student.specialityName || '';
};

/** Приводит DTO обучения студента к форме, ожидаемой StudentProfileResume. */
export const mapEducationItem = (edu, index) => ({
    id: edu.id ?? `edu-${index}`,
    educationId: edu.educationId ?? null,
    institutionId: edu.institutionId ?? edu.id ?? null,
    name: edu.institution || 'Образовательное учреждение',
    speciality: edu.direction || edu.educationLevel || edu.additionalInfo || '',
    startDate: edu.startYear ? String(edu.startYear) : '',
    endDate: edu.endYear
        ? String(edu.endYear)
        : (edu.current ? 'по настоящее время' : ''),
    webUrl: edu.webUrl || '',
    additionalInfo: edu.additionalInfo || '',
    educationType: normalizeEducationType(edu.educationType),
    direction: edu.direction || '',
    educationLevel: edu.educationLevel || '',
});
