import { API_BASE_URL } from '../config/api.js';
import { appPath } from '../config/appBase.js';
import { debug109Enabled, debugElapsed, debugStart, errorTypeOf, flagsOf, idsOf, logDebug109, presenceOf, shapeOf } from '../lib/debug109/debug109.js';

const DEBUG_ID_FIELDS = [
    'id', 'userId', 'cardId', 'recruiterId', 'studentId', 'requestId', 'responseId',
    'ownerId', 'createdById', 'employerId', 'companyId', 'specialityId', 'cityId',
];
const DEBUG_FLAG_FIELDS = [
    'role', 'status', 'accountStatus', 'emailVerified', 'studentCount',
    'totalElements', 'totalPages', 'page', 'size',
];
const DEBUG_PRESENT_FIELDS = [
    'id', 'email', 'phoneNumber', 'emailVerified', 'role', 'roles', 'authorities', 'accountStatus',
];

let authRedirectInFlight = false;
let refreshSessionHandler = null;
let unauthorizedHandler = null;

/**
 * Регистрация сессионных зависимостей из app-слоя.
 * shared/api не импортирует entities/session, чтобы не нарушать направление слоёв.
 */
export const configureApiClient = (handlers = {}) => {
    if (Object.prototype.hasOwnProperty.call(handlers, 'refreshSession')) {
        refreshSessionHandler = handlers.refreshSession || null;
    }
    if (Object.prototype.hasOwnProperty.call(handlers, 'onUnauthorized')) {
        unauthorizedHandler = handlers.onUnauthorized || null;
    }
};

/**
 * Схлопывает повторные слэши в базе API, не трогая протокол.
 * Значение из окружения иногда приходит как `/plt/api//v1/` —
 * такой URL даёт 404 на PATCH-запросах (например, сохранение анкеты).
 */
const normalizeApiBase = (base) => {
    const value = String(base ?? '');
    const protocolMatch = value.match(/^([a-z][a-z0-9+.-]*:\/\/)(.*)$/i);
    const protocol = protocolMatch ? protocolMatch[1] : '';
    const path = protocolMatch ? protocolMatch[2] : value;
    const collapsed = path.replace(/\/{2,}/g, '/');
    return collapsed.endsWith('/') ? `${protocol}${collapsed}` : `${protocol}${collapsed}/`;
};

/** Собирает URL API без двойных слэшей (`api//v1`) и без ведущего слэша в endpoint. */
export const buildApiUrl = (endpoint) => {
    const base = normalizeApiBase(API_BASE_URL);
    const cleanEndpoint = String(endpoint ?? '').replace(/^\/+/, '');
    return `${base}${cleanEndpoint}`;
};

const clearAuthAndRedirect = () => {
    if (authRedirectInFlight) return;
    authRedirectInFlight = true;
    if (typeof unauthorizedHandler === 'function') {
        unauthorizedHandler();
    } else {
        sessionStorage.setItem('showLoginAfter403', 'true');
    }
    window.dispatchEvent(new CustomEvent('resume:auth-required'));
    const path = window.location.pathname;
    const loginPath = appPath('login');
    const registrationPath = appPath('registration');
    if (!path.startsWith(loginPath) && !path.startsWith(registrationPath)) {
        window.location.href = loginPath;
    }
};

const apiClientJsonRequest = async (endpoint, options = {}, onStatus = null) => {
    const defaultHeaders = {
        'Content-Type': 'application/json',
    };

    const skipSessionClearOn403 = options.skipSessionClearOn403 === true;
    const skipAuthRedirect = options.skipAuthRedirect === true;
    const method = options.method || 'GET';
    const headers = { ...defaultHeaders, ...options.headers };
    const body = options.body;

    const url = buildApiUrl(endpoint);

    try {
        const response = await fetch(url, {
            method,
            headers,
            body,
            credentials: 'include',
            signal: options.signal,
        });

        if (typeof onStatus === 'function') onStatus(response.status);

        if (response.status === 401) {
            if (!options._retriedAfterRefresh && !endpoint.startsWith('auth/') && refreshSessionHandler) {
                try {
                    await refreshSessionHandler();
                    return apiClientJsonRequest(
                        endpoint,
                        { ...options, _retriedAfterRefresh: true },
                        onStatus,
                    );
                } catch {
                    // Refresh не удался — сессия реально мертва
                    if (!skipAuthRedirect) clearAuthAndRedirect();
                    const unauthorized = new Error('HTTP error! status: 401 - Unauthorized');
                    unauthorized.status = 401;
                    unauthorized.requiresAuth = true;
                    throw unauthorized;
                }
            }

            // После успешного refresh всё ещё 401 — чаще wrong-role / ACL,
            // а не «сессия умерла». Не выкидываем из аккаунта.
            const unauthorized = new Error('HTTP error! status: 401 - Unauthorized');
            unauthorized.status = 401;
            unauthorized.requiresAuth = true;
            if (!skipAuthRedirect && !options._retriedAfterRefresh) clearAuthAndRedirect();
            throw unauthorized;
        }

        if (response.status === 403) {
            const errorText = await response.text();
            let responseBody = null;
            try {
                responseBody = errorText ? JSON.parse(errorText) : null;
            } catch {
                responseBody = { message: errorText };
            }
            // 403 = доступ запрещён при живой сессии; сессию не сбрасываем.
            const error = new Error(responseBody?.message || 'HTTP error! status: 403 - Forbidden');
            error.status = 403;
            error.responseBody = responseBody;
            error.softForbidden = skipSessionClearOn403;
            throw error;
        }

        if (!response.ok) {
            const errorText = await response.text();
            let responseBody = null;
            try {
                responseBody = errorText ? JSON.parse(errorText) : null;
            } catch {
                responseBody = { message: errorText };
            }
            const err = new Error(responseBody?.message || `Ошибка ${response.status}`);
            err.status = response.status;
            err.responseBody = responseBody;
            throw err;
        }

        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            return await response.json();
        }
        const text = await response.text();
        if (text) {
            try {
                return JSON.parse(text);
            } catch {
                return { message: text };
            }
        }
        return {};
    } catch (error) {
        if (error?.status) throw error;

        if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
            const networkError = new Error('Не удалось выполнить запрос. Проверьте соединение и попробуйте снова.');
            networkError.cause = error;
            throw networkError;
        }

        if (error.message.includes('401') || error.message.includes('Unauthorized')) {
            error.requiresAuth = true;
        }

        throw error;
    }
};

/**
 * Обёртка с диагностикой 1.0.9. При выключенном флаге не делает ничего:
 * таймер, вычисление структуры DTO и console.log не выполняются.
 */
export const apiClientJson = async (endpoint, options = {}) => {
    const startedAt = debug109Enabled() ? debugStart() : null;
    let httpStatus = null;
    let ok = false;
    let errorType = null;
    let result;

    try {
        result = await apiClientJsonRequest(endpoint, options, (status) => {
            httpStatus = status;
        });
        ok = true;
        return result;
    } catch (error) {
        errorType = errorTypeOf(error);
        if (error?.status != null) httpStatus = error.status;
        throw error;
    } finally {
        if (startedAt != null) {
            logDebug109(() => ({
                scenario: options.debugScenario || 'apiClient',
                stage: options.debugStage,
                endpoint,
                method: options.method || 'GET',
                httpStatus,
                ok,
                errorType,
                durationMs: debugElapsed(startedAt),
                shape: shapeOf(result),
                present: presenceOf(result, DEBUG_PRESENT_FIELDS),
                ids: idsOf(result, DEBUG_ID_FIELDS),
                flags: flagsOf(result, DEBUG_FLAG_FIELDS),
            }));
        }
    }
};
