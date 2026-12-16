import { API_BASE_URL } from '../../../shared/config/api.js';
import { debug109Enabled, debugElapsed, debugStart, errorTypeOf, flagsOf, idsOf, logDebug109, presenceOf, shapeOf } from '../../../shared/lib/debug109/debug109.js';
import { isPatchResponseEmpty, mergeAuthPatch } from '../../../shared/lib/debug109/release109Logic.js';
import { applyAuthMeToStorage, readStoredAuthProfile } from '../model/storage.js';
import { parseAuthError } from './authHttp.js';
import { DEBUG_AUTH_FLAG_FIELDS, DEBUG_AUTH_PRESENT_FIELDS, DEBUG_ID_FIELDS } from './authMeApi.js';

/**
 * PATCH /auth/me — почта и телефон аккаунта.
 * Успешный пустой ответ не затирает существующие данные и не делает
 * отсутствующее emailVerified равным false.
 */
export const patchAuthAccount = async (body) => {
    const startedAt = debug109Enabled() ? debugStart() : null;
    let httpStatus = null;
    let ok = false;
    let errorType = null;
    let data = {};
    const requestedEmail = Boolean(body?.email);
    const requestedPhone = Boolean(body?.phoneNumber);

    try {
        const response = await fetch(`${API_BASE_URL}auth/me`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(body),
        });
        httpStatus = response.status;
        if (!response.ok) {
            throw await parseAuthError(response);
        }
        data = await response.json().catch(() => ({}));
        const merged = mergeAuthPatch(readStoredAuthProfile(), data);
        applyAuthMeToStorage(merged);
        ok = true;
        return merged;
    } catch (error) {
        errorType = errorTypeOf(error);
        if (error?.status != null) httpStatus = error.status;
        throw error;
    } finally {
        if (startedAt != null) {
            logDebug109(() => ({
                scenario: requestedEmail ? 'account.emailChange' : requestedPhone ? 'account.phoneChange' : 'account.contacts',
                stage: 'account.contacts.patch',
                endpoint: 'auth/me',
                method: 'PATCH',
                httpStatus,
                ok,
                errorType,
                durationMs: debugElapsed(startedAt),
                shape: shapeOf(data),
                present: presenceOf(data, DEBUG_AUTH_PRESENT_FIELDS),
                ids: idsOf(data, DEBUG_ID_FIELDS),
                flags: {
                    ...flagsOf(data, DEBUG_AUTH_FLAG_FIELDS),
                    requestedEmail,
                    requestedPhone,
                    responseEmpty: isPatchResponseEmpty(data),
                },
            }));
        }
    }
};
