export const SKILLS_VISIBLE = 8;
export const PLACEHOLDER_EDU_INFO = /^добавлено студентом$/i;

export const normalizePortfolioHref = (raw) => {
    const href = String(raw || '').trim();
    if (!href) return '';
    if (/^https?:\/\//i.test(href) || href.startsWith('mailto:') || href.startsWith('//')) {
        return href;
    }
    return `https://${href}`;
};

export const courseTone = (course) => {
    switch (course) {
        case 'FIRST':
            return 1;
        case 'SECOND':
            return 2;
        case 'THIRD':
            return 3;
        case 'FOURTH':
            return 4;
        case 'NEW':
        case 'FIFTH':
            return 'star';
        default:
            return '';
    }
};

export const calcAge = (birthDate) => {
    if (!birthDate) return null;
    const today = new Date();
    const birth = new Date(birthDate);
    if (Number.isNaN(birth.getTime())) return null;
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age -= 1;
    return age > 0 ? age : null;
};

export const ageLabel = (age) => {
    if (age == null) return '';
    const mod10 = age % 10;
    const mod100 = age % 100;
    if (mod100 >= 11 && mod100 <= 14) return `${age} лет`;
    if (mod10 === 1) return `${age} год`;
    if (mod10 >= 2 && mod10 <= 4) return `${age} года`;
    return `${age} лет`;
};

export const formatEduPeriod = (start, end) => {
    const a = start ? String(start) : '';
    const b = end ? String(end) : '';
    if (a && b) return `${a} – ${b}`;
    return a || b || '';
};

export const cleanEducationText = (value, institutionName = '') => {
    const text = String(value || '').trim();
    if (!text) return '';
    if (PLACEHOLDER_EDU_INFO.test(text)) return '';
    if (institutionName && text === String(institutionName).trim()) return '';
    return text;
};
