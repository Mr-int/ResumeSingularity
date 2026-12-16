import { API_BASE_URL } from '../../../shared/config/api.js';
import { debug109Enabled, debugElapsed, debugStart, errorTypeOf, flagsOf, idsOf, logDebug109, presenceOf, shapeOf } from '../../../shared/lib/debug109/debug109.js';
import { AUTH_FLAG_KEY, AUTH_ROLE_KEY, AUTH_USERNAME_KEY } from '../model/keys.js';
import { applyAuthMeToStorage, clearLocalAuth, clearStoredSessionProfile, extractRoleFromMe, isAdminRole, isAdminSession, normalizeRole, notifyAuthChange, setStoredRole } from '../model/storage.js';
import { DEBUG_AUTH_FLAG_FIELDS, DEBUG_AUTH_PRESENT_FIELDS, DEBUG_ID_FIELDS, fetchAuthMe } from './authMeApi.js';

let refreshInFlight = null;

const shouldSkipServerLogout = async () => {
    if (isAdminSession()) return true;
    try {
        const response = await fetch(`${API_BASE_URL}auth/me`, {
            method: 'GET',
            credentials: 'include',
        });
        if (!response.ok) return false;
        let data = {};
        const contentType = response.headers.get('content-type');
        if (contentType?.includes('application/json')) {
            try {
                data = await response.json();
            } catch {
                data = {};
            }
        }
        applyAuthMeToStorage(data);
        return isAdminRole(extractRoleFromMe(data));
    } catch {
        return false;
    }
};

const parseLoginErrorMessage = (status, errorText) => {
    let serverMessage = '';
    try {
        const parsed = JSON.parse(errorText);
        serverMessage = String(parsed?.message || parsed?.error || '').trim();
    } catch {
        serverMessage = String(errorText || '').trim();
    }

    const lower = serverMessage.toLowerCase();
    // После регистрации/протухшей сессии JWT-фильтр часто отвечает так вместо Bad credentials
    if (
        status === 401
        && (/authentication is required|full authentication is required|unauthorized/i.test(lower)
            || !serverMessage)
    ) {
        return 'Неверный логин или пароль';
    }
    if (status === 401 || status === 403) {
        return serverMessage || 'Неверный логин или пароль';
    }
    return serverMessage || `Ошибка входа (${status})`;
};

/**
 * Принудительный сброс cookie перед login/регистрацией.
 * Всегда зовём logout (и admin/logout) — иначе старый HttpOnly ACCESS_TOKEN
 * уходит с credentials:include и /auth/login отвечает 401
 * "Authentication is required", не доходя до проверки пароля.
 * Нельзя пропускать logout из‑за кэша роли ADMIN в localStorage.
 */
export const clearServerSessionBeforeLogin = async () => {
    try {
        await fetch(`${API_BASE_URL}auth/logout`, {
            method: 'POST',
            credentials: 'include',
        });
    } catch {
        /* Предварительный logout best-effort: ошибка не должна блокировать вход. */
    }
    try {
        await fetch(`${API_BASE_URL}auth/admin/logout`, {
            method: 'POST',
            credentials: 'include',
        });
    } catch {
        /* То же для admin/logout. */
    }
    localStorage.removeItem(AUTH_FLAG_KEY);
    localStorage.removeItem(`${AUTH_FLAG_KEY}_time`);
    localStorage.removeItem(AUTH_ROLE_KEY);
    clearStoredSessionProfile();
    notifyAuthChange();
};

/**
 * Авторизация пользователя
 * @param {string} username - Имя пользователя
 * @param {string} password - Пароль
 * @returns {Promise<Object>} Ответ сервера
 */
export const login = async (username, password) => {
    const startedAt = debug109Enabled() ? debugStart() : null;
    let httpStatus = null;
    let ok = false;
    let errorType = null;
    let parsedLoginData = null;

    try {
        await clearServerSessionBeforeLogin();

        const response = await fetch(`${API_BASE_URL}auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({
                username,
                password,
            }),
        });
        httpStatus = response.status;

        if (!response.ok) {
            const errorText = await response.text();
            const err = new Error(parseLoginErrorMessage(response.status, errorText));
            err.status = response.status;
            throw err;
        }

        const contentType = response.headers.get('content-type');
        const contentLength = response.headers.get('content-length');

        if (contentLength && parseInt(contentLength, 10) > 0) {
            if (contentType && contentType.includes('application/json')) {
                try {
                    parsedLoginData = await response.json();
                } catch {
                    parsedLoginData = null;
                }
            } else {
                const text = await response.text();
                if (text) {
                    try {
                        parsedLoginData = JSON.parse(text);
                    } catch {
                        parsedLoginData = null;
                    }
                }
            }
        }

        localStorage.setItem(AUTH_FLAG_KEY, 'true');
        localStorage.setItem(`${AUTH_FLAG_KEY}_time`, Date.now().toString());
        if (username != null && String(username).trim()) {
            localStorage.setItem(AUTH_USERNAME_KEY, String(username).trim());
        }

        // Login обычно 204 без тела — статус/роль берём из GET /auth/me
        applyAuthMeToStorage(parsedLoginData);
        try {
            await fetchAuthMe({ stage: 'login.post-auth-me' });
        } catch {
            /* /auth/me подтянется отдельной проверкой — вход уже состоялся. */
        }
        notifyAuthChange();
        ok = true;

        return parsedLoginData || { success: true };
    } catch (error) {
        errorType = errorTypeOf(error);
        if (error?.status != null) httpStatus = error.status;
        throw error;
    } finally {
        if (startedAt != null) {
            logDebug109(() => ({
                scenario: 'auth.login',
                stage: 'login.submit',
                endpoint: 'auth/login',
                method: 'POST',
                httpStatus,
                ok,
                errorType,
                durationMs: debugElapsed(startedAt),
                shape: shapeOf(parsedLoginData),
                present: presenceOf(parsedLoginData, DEBUG_AUTH_PRESENT_FIELDS),
                ids: idsOf(parsedLoginData, DEBUG_ID_FIELDS),
                flags: flagsOf(parsedLoginData, DEBUG_AUTH_FLAG_FIELDS),
            }));
        }
    }
};

const postRefresh = async (path) => {
    const response = await fetch(`${API_BASE_URL}${path}`, {
        method: 'POST',
        credentials: 'include',
    });
    if (!response.ok) {
        const err = new Error(`Refresh failed: ${response.status}`);
        err.status = response.status;
        throw err;
    }
    localStorage.setItem(AUTH_FLAG_KEY, 'true');
    localStorage.setItem(`${AUTH_FLAG_KEY}_time`, Date.now().toString());
    notifyAuthChange();
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
        return response.json();
    }
    return {};
};

/**
 * Выбор refresh по роли:
 * 1) GET /auth/me OK → сессия уже жива (другой запрос мог обновить cookie) —
 *    НЕ крутим refresh повторно (ротация refresh-токена иначе валит параллельные запросы).
 * 2) me=401 → auth/refresh, при 403 → auth/admin/refresh
 * Параллельные вызовы ждут один in-flight refresh.
 */
const refreshSessionInternal = async () => {
    const meResponse = await fetch(`${API_BASE_URL}auth/me`, {
        method: 'GET',
        credentials: 'include',
    });

    if (meResponse.ok) {
        let me = {};
        const contentType = meResponse.headers.get('content-type');
        if (contentType?.includes('application/json')) {
            try {
                me = await meResponse.json();
            } catch {
                me = {};
            }
        }
        const role = extractRoleFromMe(me);
        if (role) setStoredRole(role);
        localStorage.setItem(AUTH_FLAG_KEY, 'true');
        localStorage.setItem(`${AUTH_FLAG_KEY}_time`, Date.now().toString());
        notifyAuthChange();
        // Access уже валиден — повторный refresh только ломает сессию при гонках.
        return me;
    }

    if (meResponse.status === 401) {
        const storedRole = normalizeRole(localStorage.getItem(AUTH_ROLE_KEY));
        if (isAdminRole(storedRole)) {
            try {
                return await postRefresh('auth/admin/refresh');
            } catch (adminErr) {
                // fallback на обычный refresh, если роль в storage устарела
                try {
                    return await postRefresh('auth/refresh');
                } catch {
                    throw adminErr;
                }
            }
        }
        try {
            return await postRefresh('auth/refresh');
        } catch (err) {
            if (err?.status === 403) {
                const data = await postRefresh('auth/admin/refresh');
                setStoredRole('ADMIN');
                return data;
            }
            throw err;
        }
    }

    const err = new Error(`auth/me failed: ${meResponse.status}`);
    err.status = meResponse.status;
    throw err;
};

export const refreshSession = async () => {
    if (refreshInFlight) {
        return refreshInFlight;
    }
    refreshInFlight = refreshSessionInternal().finally(() => {
        refreshInFlight = null;
    });
    return refreshInFlight;
};

export const logoutServer = async () => {
    const skipLogout = await shouldSkipServerLogout();
    try {
        if (!skipLogout) {
            await fetch(`${API_BASE_URL}auth/logout`, {
                method: 'POST',
                credentials: 'include',
            });
        }
    } catch {
        /* Серверный logout best-effort: локальная сессия очищается всегда. */
    } finally {
        clearLocalAuth();
    }
};

export const logout = () => {
    clearLocalAuth();
};
