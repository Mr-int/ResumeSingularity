import {
    EMAIL_CONFIRMATION_EMAIL_KEY,
    EMAIL_CONFIRMATION_PENDING_KEY,
    REGISTRATION_PENDING_ROLE_KEY,
    REGISTRATION_USERNAME_KEY,
} from '../../../entities/session/index.js';
import { isEmailTakenError } from '../../../shared/lib/registrationIdentity.js';

export const COURSE_OPTIONS = [1, 2, 3, 4, 5];
export const COURSE_API = {
    1: 'FIRST',
    2: 'SECOND',
    3: 'THIRD',
    4: 'FOURTH',
    5: 'FIFTH',
};
export const CODE_LENGTH = 4;
export const MESSAGE_TIMEOUT = 3000;
export const MESSAGE_LEAVE_DURATION = 300;
const TAKEN_EMAILS_KEY = 'resume:taken-emails';
const REGISTER_COOLDOWN_KEY = 'resume:register-cooldown-until';
/** После 429 не долбим API — сервер режет по IP на несколько минут. */
export const REGISTER_COOLDOWN_MS = 15 * 60 * 1000;
export const USERNAME_RETRY_LIMIT = 2;
export const MIN_AGE_YEARS = 14;

/** Полных лет на сегодня по ISO-дате yyyy-MM-dd. */
export const ageFromBirthDate = (isoDate) => {
    if (!isoDate) return null;
    const birth = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(birth.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
        age -= 1;
    }
    return age;
};

/** Макс. дата рождения, при которой исполняется 15 лет (старше 14). */
export const maxBirthDateIso = () => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - (MIN_AGE_YEARS + 1));
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
};

export const birthDateErrorText = (isoDate) => {
    if (!isoDate) return 'Укажите дату рождения';
    const age = ageFromBirthDate(isoDate);
    if (age == null) return 'Некорректная дата рождения';
    if (age < 0) return 'Дата рождения не может быть в будущем';
    if (age <= MIN_AGE_YEARS) return 'Регистрация доступна с 15 лет (старше 14)';
    return '';
};

export const readTakenEmails = () => {
    try {
        const raw = sessionStorage.getItem(TAKEN_EMAILS_KEY);
        const list = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(list) ? list.map((e) => String(e).toLowerCase()) : []);
    } catch {
        return new Set();
    }
};

export const rememberTakenEmail = (email) => {
    const set = readTakenEmails();
    set.add(String(email || '').trim().toLowerCase());
    sessionStorage.setItem(TAKEN_EMAILS_KEY, JSON.stringify([...set]));
};

export const markEmailConfirmationPending = (email, username, role) => {
    sessionStorage.setItem(EMAIL_CONFIRMATION_PENDING_KEY, '1');
    sessionStorage.setItem(EMAIL_CONFIRMATION_EMAIL_KEY, email);
    sessionStorage.setItem(REGISTRATION_USERNAME_KEY, username);
    if (role) {
        sessionStorage.setItem(REGISTRATION_PENDING_ROLE_KEY, role);
    }
};

export const isRateLimitedError = (err) =>
    err?.status === 429
    || /too many|слишком много|rate limit|попробуйте позже/i.test(String(err?.message || ''));

export const getRegisterCooldownRemainingMs = () => {
    const until = Number(sessionStorage.getItem(REGISTER_COOLDOWN_KEY) || 0);
    if (!until) return 0;
    return Math.max(0, until - Date.now());
};

export const markRegisterCooldown = () => {
    sessionStorage.setItem(REGISTER_COOLDOWN_KEY, String(Date.now() + REGISTER_COOLDOWN_MS));
};

export const formatCooldownMessage = (ms) => {
    const mins = Math.max(1, Math.ceil(ms / 60000));
    return `Слишком много попыток регистрации (лимит сервера). Подождите ~${mins} мин. и попробуйте снова.`;
};

export const humanizeRegisterError = (err) => {
    if (isRateLimitedError(err)) {
        markRegisterCooldown();
        return formatCooldownMessage(getRegisterCooldownRemainingMs() || REGISTER_COOLDOWN_MS);
    }
    if (isEmailTakenError(err)) {
        return 'Эта почта уже используется';
    }
    return err?.message || 'Не удалось отправить данные';
};
