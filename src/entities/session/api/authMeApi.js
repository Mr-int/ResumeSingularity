import { API_BASE_URL } from '../../../shared/config/api.js';
import { debug109Enabled, debugElapsed, debugStart, errorTypeOf, flagsOf, idsOf, logDebug109, presenceOf, shapeOf } from '../../../shared/lib/debug109/debug109.js';
import { applyAuthMeToStorage, extractRoleFromMe } from '../model/storage.js';

const DEBUG_ID_FIELDS = [
    'id', 'userId', 'cardId', 'recruiterId', 'studentId', 'requestId', 'responseId',
];
const DEBUG_AUTH_PRESENT_FIELDS = [
    'id', 'email', 'phoneNumber', 'emailVerified', 'role', 'roles', 'authorities', 'accountStatus',
];
const DEBUG_AUTH_FLAG_FIELDS = ['role', 'accountStatus', 'emailVerified'];

const requestAuthMe = async (stage = 'authMe.load') => {
    const startedAt = debug109Enabled() ? debugStart() : null;
    let httpStatus = null;
    let ok = false;
    let errorType = null;
    let data = {};

    try {
        const response = await fetch(`${API_BASE_URL}auth/me`, {
            method: 'GET',
            credentials: 'include',
        });
        httpStatus = response.status;
        if (!response.ok) {
            const err = new Error(`auth/me failed: ${response.status}`);
            err.status = response.status;
            throw err;
        }
        const contentType = response.headers.get('content-type');
        if (contentType?.includes('application/json')) {
            try {
                data = await response.json();
            } catch {
                data = {};
            }
        }
        ok = true;
        return data;
    } catch (error) {
        errorType = errorTypeOf(error);
        if (error?.status != null) httpStatus = error.status;
        throw error;
    } finally {
        if (startedAt != null) {
            logDebug109(() => ({
                scenario: 'authMe.load',
                stage,
                endpoint: 'auth/me',
                method: 'GET',
                httpStatus,
                ok,
                errorType,
                durationMs: debugElapsed(startedAt),
                shape: shapeOf(data),
                present: presenceOf(data, DEBUG_AUTH_PRESENT_FIELDS),
                ids: idsOf(data, DEBUG_ID_FIELDS),
                flags: flagsOf(data, DEBUG_AUTH_FLAG_FIELDS),
            }));
        }
    }
};

/**
 * GET /auth/me — роль, accountStatus, emailVerified и id в localStorage.
 */
export const fetchAuthMe = async (options) => {
    const data = await requestAuthMe(options?.stage);
    // notify:false — обновляем кэш, но не провоцируем повторный AUTH_CHANGE_EVENT.
    applyAuthMeToStorage(data, options);
    return data;
};

/**
 * Роль из серверного /auth/me без записи в localStorage и без события AUTH_CHANGE_EVENT.
 * Нужна компонентам, которые обязаны читать сервер, но не должны сами провоцировать
 * повторный fetch (иначе зацикливание слушателя AUTH_CHANGE_EVENT).
 */
export const fetchAuthMeRole = async () => {
    const data = await requestAuthMe('authMe.role');
    return extractRoleFromMe(data);
};

export { DEBUG_AUTH_FLAG_FIELDS, DEBUG_AUTH_PRESENT_FIELDS, DEBUG_ID_FIELDS };
