import { COOPERATION_FORMAT, ENGAGEMENT, REQUEST_STATUS, RESPONSE_STATUS, SALARY_TAX, labelOf, namesById } from '../model/recruitmentStatus.js';


const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export const REQUEST_STATUS_META = {
    DRAFT: { label: REQUEST_STATUS.DRAFT, tone: 'draft' },
    OPEN: { label: REQUEST_STATUS.OPEN, tone: 'open' },
    CLOSED: { label: REQUEST_STATUS.CLOSED, tone: 'closed' },
};

export const RESPONSE_STATUS_META = {
    PENDING: { label: RESPONSE_STATUS.PENDING, tone: 'pending' },
    ACCEPTED: { label: RESPONSE_STATUS.ACCEPTED, tone: 'accepted' },
    REJECTED: { label: RESPONSE_STATUS.REJECTED, tone: 'rejected' },
};

export const requestStatusMeta = (status) => {
    const normalized = String(status || '').toUpperCase();
    // Старые записи со снятым статусом архива показываем как закрытые.
    if (normalized === 'ARCHIVED') return REQUEST_STATUS_META.CLOSED;
    return REQUEST_STATUS_META[normalized] || {
        label: labelOf(REQUEST_STATUS, normalized, 'Не указан'),
        tone: 'closed',
    };
};

export const responseStatusMeta = (status) => (
    RESPONSE_STATUS_META[status] || {
        label: labelOf(RESPONSE_STATUS, status, 'Не указан'),
        tone: 'pending',
    }
);

export const requestKind = (request) => (
    labelOf(COOPERATION_FORMAT, request?.cooperationFormat, 'Формат не указан')
);

export function requestTitle(request, specialities = []) {
    const title = String(request?.companyName || request?.requestTitle || request?.title || '').trim();
    if (title) return title;

    const specialityNames = namesById(request?.specialityIds, specialities);
    if (specialityNames !== '—') return specialityNames;

    return 'Заявка на подбор';
}

export function requestCity(request, cities = []) {
    const value = namesById(request?.cityIds, cities);
    return value === '—' ? 'Город не указан' : value;
}

export function pluralStudents(value) {
    const count = Math.abs(Number(value));
    if (!Number.isInteger(count) || count <= 0) return 'студентов';
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return 'студент';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'студента';
    return 'студентов';
}

export function studentsText(request) {
    const count = Number(request?.studentCount);
    if (!Number.isInteger(count) || count <= 0) return 'Кол-во студентов не указано';
    return `${count} ${pluralStudents(count)}`;
}

export function parseDate(value) {
    if (!value) return null;
    const text = String(value);
    const date = new Date(text.length === 16 ? `${text}:00` : text);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value) {
    const date = parseDate(value);
    if (!date) return '—';
    return `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;
}

export function isRequestExpired(request, now = new Date()) {
    if (String(request?.status || '').toUpperCase() !== 'OPEN' || !request?.publishedTo) return false;
    const match = String(request.publishedTo).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return false;
    const [, year, month, day] = match;
    const deadlineDate = `${year}-${month}-${day}`;
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return deadlineDate < today;
}

export function isRequestNotStarted(request, now = new Date()) {
    if (String(request?.status || '').toUpperCase() !== 'OPEN' || !request?.publishedFrom) return false;
    const match = String(request.publishedFrom).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return false;
    const [, year, month, day] = match;
    const startDate = `${year}-${month}-${day}`;
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return startDate > today;
}

export function deadlineText(request) {
    if (!request?.publishedTo) return 'Бессрочно';
    return `Набор до ${formatDate(request.publishedTo)}`;
}

const formatSalaryAmount = (value) => String(Math.trunc(Number(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const SALARY_PERIOD_SUFFIX = {
    HOUR: 'час',
    DAY: 'день',
    MONTH: 'мес',
    PROJECT: 'проект',
};

export function requestSalaryText(request) {
    if (request?.paid !== true) return 'Без оплаты';
    const hasSalaryValue = request?.salary != null && String(request.salary).trim() !== '';
    const amount = Number(request?.salary);
    if (!hasSalaryValue || !Number.isFinite(amount) || amount < 0) return '';
    const suffix = SALARY_PERIOD_SUFFIX[request?.payPeriod] || SALARY_PERIOD_SUFFIX.MONTH;
    const tax = request?.salaryTax ? labelOf(SALARY_TAX, request.salaryTax, '') : '';
    const salary = `${formatSalaryAmount(amount)} ₽/${suffix}`;
    return tax ? `${salary} · ${tax.toLowerCase()}` : salary;
}

/** Верхняя строка метаданных карточки предложения: формат, город, занятость, оплата. */
export function jobPrimaryMeta(request, cities = []) {
    const cityNames = namesById(request?.cityIds, cities);
    const city = cityNames !== '—' ? cityNames : String(request?.city || '').trim();
    const workFormat = String(request?.workFormat || request?.format || '').trim();
    const salary = requestSalaryText(request);

    const parts = [
        request?.cooperationFormat ? labelOf(COOPERATION_FORMAT, request.cooperationFormat, '') : '',
        city,
        workFormat,
        request?.engagement ? labelOf(ENGAGEMENT, request.engagement, '') : '',
        salary,
    ].filter(Boolean);

    return parts.length ? parts.join(' · ') : 'Условия не указаны';
}

/** Нижняя строка метаданных карточки предложения: количество студентов и дедлайн набора. */
export function jobSecondaryMeta(request) {
    return `${studentsText(request)} · ${deadlineText(request)}`;
}

export function responseDateValue(response) {
    return response?.createdAt
        || response?.createdDate
        || response?.responseDate
        || response?.appliedAt
        || null;
}

export function formatResponseDate(value) {
    const date = parseDate(value);
    if (!date) return null;
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}, ${hours}:${minutes}`;
}

export function studentName(response) {
    return [response?.firstName, response?.lastName].filter(Boolean).join(' ').trim() || 'Студент';
}

export function studentInitials(response) {
    const first = String(response?.firstName || '').trim();
    const last = String(response?.lastName || '').trim();
    if (first && last) return `${first[0]}${last[0]}`.toUpperCase();
    const name = studentName(response);
    return name.slice(0, 2).toUpperCase();
}

export function avatarTone(seed) {
    const text = String(seed || '');
    let sum = 0;
    for (let index = 0; index < text.length; index += 1) {
        sum += text.charCodeAt(index);
    }
    return (sum % 4) + 1;
}

export function sortResponseDate(response) {
    const date = parseDate(responseDateValue(response));
    return date ? date.getTime() : 0;
}
