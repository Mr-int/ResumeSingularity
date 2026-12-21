import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createEmailAvailabilityChecker,
    EMAIL_CHECK_CACHE_TTL_MS,
    EMAIL_CHECK_DEBOUNCE_MS,
    normalizeEmailForCheck,
} from '../src/shared/lib/emailAvailability.js';

test('1. нормализация email: trim + lowercase', () => {
    assert.equal(normalizeEmailForCheck('  User@Example.COM '), 'user@example.com');
    assert.equal(normalizeEmailForCheck(null), '');
});

test('2. debounce и TTL соответствуют требованиям', () => {
    assert.ok(EMAIL_CHECK_DEBOUNCE_MS >= 400 && EMAIL_CHECK_DEBOUNCE_MS <= 600);
    assert.equal(EMAIL_CHECK_CACHE_TTL_MS, 30_000);
});

test('3. запрос получает нормализованный email и возвращает taken', async () => {
    const calls = [];
    const checker = createEmailAvailabilityChecker({
        request: async (email) => {
            calls.push(email);
            return { taken: email === 'taken@example.com' };
        },
    });

    assert.deepEqual(await checker.check('  Taken@Example.com '), { taken: true, cached: false });
    assert.deepEqual(await checker.check('free@example.com'), { taken: false, cached: false });
    assert.deepEqual(calls, ['taken@example.com', 'free@example.com']);
});

test('4. результат кэшируется на 30 секунд по нормализованному email', async () => {
    let now = 1_000_000;
    let requestCount = 0;
    const checker = createEmailAvailabilityChecker({
        now: () => now,
        request: async () => {
            requestCount += 1;
            return { taken: requestCount > 1 };
        },
    });

    const first = await checker.check('  User@Example.com ');
    assert.deepEqual(first, { taken: false, cached: false });
    assert.equal(checker.getCached('user@example.com'), false);

    const cached = await checker.check('USER@example.com');
    assert.deepEqual(cached, { taken: false, cached: true });
    assert.equal(requestCount, 1);

    now += EMAIL_CHECK_CACHE_TTL_MS - 1;
    assert.deepEqual(await checker.check('user@example.com'), { taken: false, cached: true });
    assert.equal(requestCount, 1);

    now += 2;
    const refreshed = await checker.check('user@example.com');
    assert.deepEqual(refreshed, { taken: true, cached: false });
    assert.equal(requestCount, 2);
});

test('5. сетевая ошибка не кэшируется, повторный запрос выполняется снова', async () => {
    let attempts = 0;
    const checker = createEmailAvailabilityChecker({
        request: async () => {
            attempts += 1;
            if (attempts === 1) throw new Error('network down');
            return { taken: false };
        },
    });

    await assert.rejects(() => checker.check('user@example.com'), /network down/);
    assert.equal(checker.getCached('user@example.com'), null);

    assert.deepEqual(await checker.check('user@example.com'), { taken: false, cached: false });
    assert.equal(attempts, 2);
});

test('6. AbortSignal передаётся в запрос, отменённый ответ не кэшируется', async () => {
    const controller = new AbortController();
    let receivedSignal = null;
    const checker = createEmailAvailabilityChecker({
        request: async (_email, { signal }) => {
            receivedSignal = signal;
            controller.abort();
            return { taken: true };
        },
    });

    await assert.rejects(
        () => checker.check('user@example.com', { signal: controller.signal }),
        (err) => err.name === 'AbortError',
    );
    assert.equal(receivedSignal, controller.signal);
    assert.equal(checker.getCached('user@example.com'), null);
});

test('7. кэш раздельный для разных адресов и очищается', async () => {
    const calls = [];
    const checker = createEmailAvailabilityChecker({
        request: async (email) => {
            calls.push(email);
            return { taken: email.startsWith('taken') };
        },
    });

    await checker.check('taken@example.com');
    await checker.check('free@example.com');
    assert.equal(checker.getCached('taken@example.com'), true);
    assert.equal(checker.getCached('free@example.com'), false);

    checker.clearCache();
    assert.equal(checker.getCached('taken@example.com'), null);
    assert.equal(calls.length, 2);
});

test('8. ответ без boolean taken трактуется как свободный email', async () => {
    const checker = createEmailAvailabilityChecker({
        request: async () => ({}),
    });
    assert.deepEqual(await checker.check('user@example.com'), { taken: false, cached: false });
});
