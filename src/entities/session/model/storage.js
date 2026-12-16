import { AUTH_ACCOUNT_STATUS_KEY, AUTH_CHANGE_EVENT, AUTH_EMAIL_VERIFIED_KEY, AUTH_FLAG_KEY, AUTH_ROLE_KEY, AUTH_USER_ID_KEY, AUTH_USERNAME_KEY, EMAIL_CONFIRMATION_EMAIL_KEY, EMAIL_CONFIRMATION_PENDING_KEY, REGISTRATION_PENDING_ROLE_KEY, REGISTRATION_TEMP_PASSWORD_KEY, REGISTRATION_USERNAME_KEY } from './keys.js';

export const notifyAuthChange = () => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
    }
};

export const normalizeRole = (raw) => {
    const value = String(raw || '').trim().toUpperCase().replace(/^ROLE_/, '');
    return value || null;
};

export const isAdminRole = (role) => normalizeRole(role) === 'ADMIN';

export const extractRoleFromMe = (me) => {
    if (!me || typeof me !== 'object') return null;
    if (me.role != null) return normalizeRole(me.role);
    if (Array.isArray(me.roles) && me.roles.length) {
        const roles = me.roles.map((r) => normalizeRole(typeof r === 'string' ? r : r?.name || r?.role));
        if (roles.some(isAdminRole)) return 'ADMIN';
        return roles.find(Boolean) || null;
    }
    if (Array.isArray(me.authorities) && me.authorities.length) {
        const list = me.authorities.map((a) =>
            normalizeRole(typeof a === 'string' ? a : a?.authority || a?.role),
        );
        if (list.some(isAdminRole)) return 'ADMIN';
        return list.find(Boolean) || null;
    }
    return null;
};

export const setStoredRole = (role) => {
    const normalized = normalizeRole(role);
    if (normalized) {
        localStorage.setItem(AUTH_ROLE_KEY, normalized);
    }
};

export const clearStoredSessionProfile = () => {
    localStorage.removeItem(AUTH_USER_ID_KEY);
    localStorage.removeItem(AUTH_ACCOUNT_STATUS_KEY);
    localStorage.removeItem(AUTH_EMAIL_VERIFIED_KEY);
};

/** Кэш полей AuthMeDTO после GET /auth/me. */
export const applyAuthMeToStorage = (me, { notify = true } = {}) => {
    if (!me || typeof me !== 'object') return;
    const role = extractRoleFromMe(me);
    if (role) setStoredRole(role);
    if (me.id != null && String(me.id).trim()) {
        localStorage.setItem(AUTH_USER_ID_KEY, String(me.id).trim());
    }
    if (me.username != null && String(me.username).trim()) {
        localStorage.setItem(AUTH_USERNAME_KEY, String(me.username).trim());
    }
    if (me.accountStatus != null && String(me.accountStatus).trim()) {
        localStorage.setItem(
            AUTH_ACCOUNT_STATUS_KEY,
            String(me.accountStatus).trim().toUpperCase(),
        );
    }
    if (typeof me.emailVerified === 'boolean') {
        localStorage.setItem(AUTH_EMAIL_VERIFIED_KEY, me.emailVerified ? '1' : '0');
    }
    if (notify) notifyAuthChange();
};

export const getStoredAccountStatus = () =>
    String(localStorage.getItem(AUTH_ACCOUNT_STATUS_KEY) || '').toUpperCase() || null;

export const getStoredEmailVerified = () => {
    const raw = localStorage.getItem(AUTH_EMAIL_VERIFIED_KEY);
    if (raw === '1') return true;
    if (raw === '0') return false;
    return null;
};

export const getStoredUserId = () => localStorage.getItem(AUTH_USER_ID_KEY) || null;

export const getStoredRole = () => normalizeRole(localStorage.getItem(AUTH_ROLE_KEY));

export const readStoredAuthProfile = () => ({
    id: getStoredUserId() || undefined,
    username: localStorage.getItem(AUTH_USERNAME_KEY) || undefined,
    accountStatus: getStoredAccountStatus() || undefined,
    emailVerified: getStoredEmailVerified() ?? undefined,
});

export const isAdminSession = () => isAdminRole(localStorage.getItem(AUTH_ROLE_KEY));

/** Черновик регистрации в sessionStorage (почта/логин/ожидание кода). */
export const clearRegistrationDraft = () => {
    sessionStorage.removeItem(EMAIL_CONFIRMATION_PENDING_KEY);
    sessionStorage.removeItem(EMAIL_CONFIRMATION_EMAIL_KEY);
    sessionStorage.removeItem(REGISTRATION_USERNAME_KEY);
    sessionStorage.removeItem(REGISTRATION_TEMP_PASSWORD_KEY);
    sessionStorage.removeItem(REGISTRATION_PENDING_ROLE_KEY);
};

export const isEmailConfirmationPending = () =>
    sessionStorage.getItem(EMAIL_CONFIRMATION_PENDING_KEY) === '1';

/** Есть незавершённая регистрация именно для этой роли. */
export const isRegistrationPendingForRole = (role) => {
    if (!isEmailConfirmationPending() || !role) return false;
    const pendingRole = sessionStorage.getItem(REGISTRATION_PENDING_ROLE_KEY);
    // Старые сессии без ключа роли — только студент (раньше pending был только у студента)
    if (!pendingRole) return role === 'student';
    return pendingRole === role;
};

const getCookie = (name) => {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) {
        return parts.pop().split(';').shift();
    }
    return null;
};

const hasAuthCookies = () => {
    // HttpOnly-cookie с JS не читаются — проверка только для редких non-HttpOnly случаев.
    const accessToken = getCookie('ACCESS_TOKEN');
    const refreshToken = getCookie('REFRESH_TOKEN');
    return !!(accessToken || refreshToken);
};

export const isAuthenticated = () => {
    const authFlag = localStorage.getItem(AUTH_FLAG_KEY);
    const authTime = localStorage.getItem(`${AUTH_FLAG_KEY}_time`);
    const hasTokens = hasAuthCookies();

    if (authFlag === 'true') {
        if (authTime) {
            const timeDiff = Date.now() - parseInt(authTime, 10);
            const hours24 = 24 * 60 * 60 * 1000;
            if (timeDiff > hours24) {
                localStorage.removeItem(AUTH_FLAG_KEY);
                localStorage.removeItem(`${AUTH_FLAG_KEY}_time`);
                queueMicrotask(notifyAuthChange);
                return false;
            }
        }
        return true;
    }

    if (hasTokens) {
        localStorage.setItem(AUTH_FLAG_KEY, 'true');
        localStorage.setItem(`${AUTH_FLAG_KEY}_time`, Date.now().toString());
        return true;
    }

    return false;
};

export const clearLocalAuth = () => {
    localStorage.removeItem(AUTH_FLAG_KEY);
    localStorage.removeItem(`${AUTH_FLAG_KEY}_time`);
    localStorage.removeItem(AUTH_USERNAME_KEY);
    localStorage.removeItem(AUTH_ROLE_KEY);
    clearStoredSessionProfile();
    // Черновик подтверждения почты НЕ трогаем — иначе после ухода на /login
    // сессия confirm-email теряется, а почта на сервере уже занята.
    document.cookie.split(';').forEach((c) => {
        document.cookie = c
            .replace(/^ +/, '')
            .replace(/=.*/, `=;expires=${new Date().toUTCString()};path=/`);
    });
    notifyAuthChange();
};
