export const EMAIL_CHECK_DEBOUNCE_MS = 500;
export const EMAIL_CHECK_CACHE_TTL_MS = 30_000;

export const normalizeEmailForCheck = (email) => String(email ?? '').trim().toLowerCase();

/**
 * Проверка занятости email с кэшем по нормализованному адресу.
 * Запрос передаётся снаружи, чтобы модуль оставался независимым от сети и транспорта.
 */
export const createEmailAvailabilityChecker = ({
    request,
    now = () => Date.now(),
    ttlMs = EMAIL_CHECK_CACHE_TTL_MS,
    maxEntries = 100,
} = {}) => {
    const cache = new Map();

    const readCache = (key) => {
        const entry = cache.get(key);
        if (!entry) return null;
        if (entry.expiresAt <= now()) {
            cache.delete(key);
            return null;
        }
        return entry.taken;
    };

    const writeCache = (key, taken) => {
        if (!key) return;
        if (!cache.has(key) && cache.size >= maxEntries) {
            const oldestKey = cache.keys().next().value;
            if (oldestKey !== undefined) cache.delete(oldestKey);
        }
        cache.delete(key);
        cache.set(key, { taken, expiresAt: now() + ttlMs });
    };

    const getCached = (email) => {
        const key = normalizeEmailForCheck(email);
        if (!key) return null;
        return readCache(key);
    };

    const check = async (email, { signal } = {}) => {
        const key = normalizeEmailForCheck(email);
        if (!key) throw new Error('Email is required');
        if (typeof request !== 'function') throw new Error('Email check request is not configured');

        const cached = readCache(key);
        if (cached !== null) {
            return { taken: cached, cached: true };
        }

        const response = await request(key, { signal });

        if (signal?.aborted) {
            const abortError = new Error('Aborted');
            abortError.name = 'AbortError';
            throw abortError;
        }

        const taken = response?.taken === true;
        writeCache(key, taken);
        return { taken, cached: false };
    };

    const clearCache = () => cache.clear();

    return { check, getCached, clearCache };
};
