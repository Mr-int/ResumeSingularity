import { API_BASE_URL } from '../../../shared/config/api.js';
import { debug109Enabled, debugElapsed, debugStart, errorTypeOf, logDebug109 } from '../../../shared/lib/debug109/debug109.js';
import { parseAuthError } from './authHttp.js';

export const forgotPassword = async (email) => {
    const url = `${API_BASE_URL}auth/forgot-password`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email }),
    });
    if (!response.ok) {
        throw await parseAuthError(response);
    }
    return {};
};

/** POST /auth/change-password */
export const changePassword = async (currentPassword, newPassword) => {
    const startedAt = debug109Enabled() ? debugStart() : null;
    let httpStatus = null;
    let ok = false;
    let errorType = null;

    try {
        const response = await fetch(`${API_BASE_URL}auth/change-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ currentPassword, newPassword }),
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
                scenario: 'account.passwordChange',
                stage: 'account.password.change',
                endpoint: 'auth/change-password',
                method: 'POST',
                httpStatus,
                ok,
                errorType,
                durationMs: debugElapsed(startedAt),
            }));
        }
    }
};

/**
 * POST /auth/reset-password
 */
export const resetPassword = async ({ email, code, newPassword, passwordConfirm }) => {
    const url = `${API_BASE_URL}auth/reset-password`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
            email,
            code,
            newPassword,
            passwordConfirm,
        }),
    });
    if (!response.ok) {
        throw await parseAuthError(response);
    }
    return {};
};

export const verifyResetPasswordCode = async (email, code) => {
    const probeA = `ProbeOk1!${Date.now()}`;
    const probeB = `ProbeBad2!${Date.now()}`;
    try {
        await resetPassword({
            email,
            code,
            newPassword: probeA,
            passwordConfirm: probeB,
        });
        return 'ok';
    } catch (err) {
        const message = String(err?.message || '').toLowerCase();
        const looksLikeBadCode =
            /код|code|otp|истёк|истек|expired|неверн|invalid|wrong|incorrect/.test(message);
        const looksLikeMismatch =
            /совпад|match|confirm|одинаков|различ|не совпад/.test(message);

        if (looksLikeBadCode && !looksLikeMismatch) {
            throw err;
        }
        if (looksLikeMismatch) {
            return 'ok';
        }
        if (looksLikeBadCode) {
            throw err;
        }
        const unknown = new Error(
            message || 'Не удалось проверить код. Запросите новый или попробуйте снова.',
        );
        unknown.status = err?.status;
        throw unknown;
    }
};
