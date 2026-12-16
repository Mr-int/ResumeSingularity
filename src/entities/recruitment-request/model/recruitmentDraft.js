/**
 * Локальная страховка для незавершённых заявок.
 *
 * Серверный черновик создаётся/обновляется через API, но при сетевой ошибке
 * форма всё равно сохраняется в localStorage — при возврате на страницу
 * пользователь получает свои данные обратно.
 */

export const NEW_REQUEST_DRAFT_KEY = 'recruitment-request-draft:new';

export const requestDraftKey = (id) => `recruitment-request-draft:${id ?? 'new'}`;

const isFormShape = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export function readRequestDraft(key) {
    if (typeof window === 'undefined') return null;
    try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !isFormShape(parsed.form)) return null;
        return {
            form: parsed.form,
            serverDraftId: parsed.serverDraftId == null ? null : String(parsed.serverDraftId),
            savedAt: Number(parsed.savedAt) || 0,
        };
    } catch {
        return null;
    }
}

export function writeRequestDraft(key, form, serverDraftId = null) {
    if (typeof window === 'undefined' || !isFormShape(form)) return;
    try {
        window.localStorage.setItem(key, JSON.stringify({
            form,
            serverDraftId: serverDraftId == null ? null : String(serverDraftId),
            savedAt: Date.now(),
        }));
    } catch {
        // Приватный режим/переполнение — серверный черновик остаётся основным.
    }
}

export function clearRequestDraft(key) {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.removeItem(key);
    } catch {
        // Ничего не ломаем, если хранилище недоступно.
    }
}
