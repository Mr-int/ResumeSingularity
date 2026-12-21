import { API_BASE_URL } from '../../../shared/config/api.js';
import { debug109Enabled, debugElapsed, debugStart, errorTypeOf, logDebug109 } from '../../../shared/lib/debug109/debug109.js';
import { createEmailAvailabilityChecker } from '../../../shared/lib/emailAvailability.js';
import { AUTH_FLAG_KEY } from '../model/keys.js';
import { fetchAuthMe } from './authMeApi.js';
import { parseAuthError } from './authHttp.js';

/**
 * POST /auth/check-email
 * Публичная проверка занятости почты без побочных эффектов.
 */
export const checkEmail = async (email, { signal } = {}) => {
    const response = await fetch(`${API_BASE_URL}auth/check-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
        signal,
    });
    if (!response.ok) {
        throw await parseAuthError(response);
    }
    const data = await response.json();
    return { taken: data?.taken === true };
};

const emailAvailability = createEmailAvailabilityChecker({ request: checkEmail });

export const checkEmailAvailability = (email, options) => emailAvailability.check(email, options);
export const getCachedEmailAvailability = (email) => emailAvailability.getCached(email);
export const clearEmailAvailabilityCache = () => emailAvailability.clearCache();

/**
 * POST /auth/register-student
 */
export const registerStudent = async (body) => {
    const url = `${API_BASE_URL}auth/register-student`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
    });
    if (!response.ok) {
        throw await parseAuthError(response);
    }
    localStorage.setItem(AUTH_FLAG_KEY, 'true');
    localStorage.setItem(`${AUTH_FLAG_KEY}_time`, Date.now().toString());
    try {
        await fetchAuthMe();
    } catch {
        /* cookie уже есть — me подтянется на следующем шаге */
    }
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
        return response.json();
    }
    return {};
};

/**
 * POST /auth/register-recruiter
 */
export const registerRecruiter = async (body) => {
    const url = `${API_BASE_URL}auth/register-recruiter`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
    });
    if (!response.ok) {
        throw await parseAuthError(response);
    }
    localStorage.setItem(AUTH_FLAG_KEY, 'true');
    localStorage.setItem(`${AUTH_FLAG_KEY}_time`, Date.now().toString());
    try {
        await fetchAuthMe();
    } catch {
        /* cookie уже есть — me подтянется в кабинете */
    }
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
        return response.json();
    }
    return {};
};

/**
 * POST /auth/confirm-email
 * @param {string} code
 */
export const confirmEmail = async (code) => {
    const startedAt = debug109Enabled() ? debugStart() : null;
    let httpStatus = null;
    let ok = false;
    let errorType = null;

    try {
        const response = await fetch(`${API_BASE_URL}auth/confirm-email`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ code }),
        });
        httpStatus = response.status;
        if (!response.ok) {
            throw await parseAuthError(response);
        }
        try {
            await fetchAuthMe({ stage: 'account.emailConfirmation.post-me' });
        } catch {
            /* сессия могла ещё не отдавать me — не валим confirm */
        }
        ok = true;
        return {};
    } catch (error) {
        errorType = errorTypeOf(error);
        if (error?.status != null) httpStatus = error.status;
        throw error;
    } finally {
        if (startedAt != null) {
            logDebug109(() => ({
                scenario: 'account.emailConfirmation',
                stage: 'account.email.confirm',
                endpoint: 'auth/confirm-email',
                method: 'POST',
                httpStatus,
                ok,
                errorType,
                durationMs: debugElapsed(startedAt),
            }));
        }
    }
};

export const resendEmailConfirmation = async () => {
    const startedAt = debug109Enabled() ? debugStart() : null;
    let httpStatus = null;
    let ok = false;
    let errorType = null;

    try {
        const response = await fetch(`${API_BASE_URL}auth/resend-email-confirmation`, {
            method: 'POST',
            credentials: 'include',
        });
        httpStatus = response.status;
        if (!response.ok) {
            throw await parseAuthError(response);
        }
        ok = true;
        return {};
    } catch (error) {
        errorType = errorTypeOf(error);
        if (error?.status != null) httpStatus = error.status;
        throw error;
    } finally {
        if (startedAt != null) {
            logDebug109(() => ({
                scenario: 'account.emailResend',
                stage: 'account.email.resend',
                endpoint: 'auth/resend-email-confirmation',
                method: 'POST',
                httpStatus,
                ok,
                errorType,
                durationMs: debugElapsed(startedAt),
            }));
        }
    }
};
