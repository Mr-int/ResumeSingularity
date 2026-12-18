import test from 'node:test';
import assert from 'node:assert/strict';
import {
    buildActiveRequestFilterChips,
    buildRecruitmentFilterRequest,
    countActiveRequestFilters,
    emptyRequestFilterValues,
    hasRequestFilterErrors,
    parseRequestListState,
    removeRequestFilterChip,
    serializeRequestListState,
    toRequestFilterCriteria,
    validateRequestFilters,
} from '../src/entities/recruitment-request/model/recruitmentRequestFilters.js';

const filledFilters = () => ({
    hasNewResponses: 'true',
    cityIds: ['1', '2'],
    specialityIds: ['3'],
    companyIds: ['10'],
    workFormats: ['OFFICE', 'HYBRID'],
    publishedFrom: '2026-01-01',
    publishedTo: '2026-01-31',
    createdFrom: '2025-12-01',
    createdTo: '2025-12-31',
    responsesCountFrom: '1',
    responsesCountTo: '5',
    salaryFrom: '50000',
    salaryTo: '90000,5',
    studentsNeededFrom: '1',
    studentsNeededTo: '3',
});

test('фильтры: по умолчанию состояние пустое, страница 1, сортировка default', () => {
    const state = parseRequestListState('');
    assert.equal(state.tab, 'requests');
    assert.equal(state.status, '');
    assert.equal(state.sortValue, 'default');
    assert.equal(state.page, 1);
    assert.deepEqual(state.filters, emptyRequestFilterValues());

    const params = serializeRequestListState(state);
    assert.equal(params.toString(), '');
});

test('фильтры: сериализация и восстановление всех параметров из URL', () => {
    const params = serializeRequestListState({
        tab: 'requests',
        status: 'OPEN',
        filters: filledFilters(),
        sortValue: 'title',
        page: 3,
    });

    const parsed = parseRequestListState(params);
    assert.equal(parsed.tab, 'requests');
    assert.equal(parsed.status, 'OPEN');
    assert.equal(parsed.sortValue, 'title');
    assert.equal(parsed.page, 3);
    assert.deepEqual(parsed.filters.cityIds, ['1', '2']);
    assert.deepEqual(parsed.filters.specialityIds, ['3']);
    assert.deepEqual(parsed.filters.companyIds, ['10']);
    assert.deepEqual(parsed.filters.workFormats, ['OFFICE', 'HYBRID']);
    assert.equal(parsed.filters.hasNewResponses, 'true');
    assert.equal(parsed.filters.publishedFrom, '2026-01-01');
    assert.equal(parsed.filters.publishedTo, '2026-01-31');
    assert.equal(parsed.filters.createdFrom, '2025-12-01');
    assert.equal(parsed.filters.createdTo, '2025-12-31');
    assert.equal(parsed.filters.responsesCountFrom, '1');
    assert.equal(parsed.filters.responsesCountTo, '5');
    assert.equal(parsed.filters.salaryFrom, '50000');
    assert.equal(parsed.filters.salaryTo, '90000.5');
    assert.equal(parsed.filters.studentsNeededFrom, '1');
    assert.equal(parsed.filters.studentsNeededTo, '3');

    assert.equal(params.get('sortBy'), 'title');
    assert.equal(params.get('sortDirection'), 'ASC');
    assert.equal(params.get('page'), '3');
    assert.equal(params.get('hasNewResponses'), 'true');
});

test('фильтры: повторяющиеся и перечисленные через запятую ID разбираются корректно', () => {
    const params = new URLSearchParams([
        ['cityIds', '1,2'],
        ['cityIds', '2'],
        ['cityIds', '3'],
        ['workFormats', 'REMOTE,office'],
        ['workFormats', 'UNKNOWN'],
        ['status', 'open'],
        ['tab', 'responses'],
        ['page', '-4'],
        ['sortBy', 'title'],
        ['sortDirection', 'DESC'],
    ]);
    const parsed = parseRequestListState(params);
    assert.deepEqual(parsed.filters.cityIds, ['1', '2', '3']);
    assert.deepEqual(parsed.filters.workFormats, ['REMOTE', 'OFFICE']);
    assert.equal(parsed.status, 'OPEN');
    assert.equal(parsed.tab, 'responses');
    assert.equal(parsed.page, 1);
    assert.equal(parsed.sortValue, 'title');
});

test('фильтры: для черновиков дата публикации не сериализуется, не парсится и не уходит в API', () => {
    const filters = { ...filledFilters(), publishedFrom: '2026-01-01', publishedTo: '2026-01-31' };
    const params = serializeRequestListState({ status: 'DRAFT', filters });
    assert.equal(params.get('publishedFrom'), null);
    assert.equal(params.get('publishedTo'), null);

    const parsed = parseRequestListState(new URLSearchParams('status=DRAFT&publishedFrom=2026-01-01&publishedTo=2026-01-31'));
    assert.equal(parsed.filters.publishedFrom, '');
    assert.equal(parsed.filters.publishedTo, '');

    const criteria = toRequestFilterCriteria({ status: 'DRAFT', filters });
    assert.equal(criteria.publishedFrom, undefined);
    assert.equal(criteria.publishedTo, undefined);
    const body = buildRecruitmentFilterRequest(criteria);
    assert.equal(body.status, 'DRAFT');
    assert.equal(body.publishedFrom, undefined);
    assert.equal(body.publishedTo, undefined);
});

test('фильтры: валидация всех диапазонов from <= to и числовых ограничений', () => {
    assert.deepEqual(validateRequestFilters(emptyRequestFilterValues()), {});
    assert.deepEqual(validateRequestFilters(filledFilters()), {});

    const equalRanges = {
        publishedFrom: '2026-01-10',
        publishedTo: '2026-01-10',
        createdFrom: '2026-01-10',
        createdTo: '2026-01-10',
        responsesCountFrom: '2',
        responsesCountTo: '2',
        salaryFrom: '1,5',
        salaryTo: '1.5',
        studentsNeededFrom: '1',
        studentsNeededTo: '1',
    };
    assert.deepEqual(validateRequestFilters(equalRanges), {});

    const invalid = validateRequestFilters({
        publishedFrom: '2026-02-01',
        publishedTo: '2026-01-01',
        createdFrom: '2026-02-01',
        createdTo: '2026-01-01',
        responsesCountFrom: '5',
        responsesCountTo: '2',
        salaryFrom: '100.5',
        salaryTo: '50',
        studentsNeededFrom: '4',
        studentsNeededTo: '2',
    });
    assert.ok(invalid.publishedTo);
    assert.ok(invalid.createdTo);
    assert.ok(invalid.responsesCountTo);
    assert.ok(invalid.salaryTo);
    assert.ok(invalid.studentsNeededTo);
    assert.equal(hasRequestFilterErrors({
        salaryFrom: '100',
        salaryTo: '50',
    }), true);

    const nonNumeric = validateRequestFilters({
        responsesCountFrom: '1.5',
        salaryFrom: '-1',
        studentsNeededFrom: '0',
        createdFrom: 'not-a-date',
    });
    assert.ok(nonNumeric.responsesCountFrom);
    assert.ok(nonNumeric.salaryFrom);
    assert.ok(nonNumeric.studentsNeededFrom);
    assert.ok(nonNumeric.createdFrom);
});

test('фильтры: счётчик активных фильтров, чипсы и удаление по ключу', () => {
    const filters = filledFilters();
    assert.equal(countActiveRequestFilters(filters), 10);
    assert.equal(countActiveRequestFilters({ hasNewResponses: 'false' }), 1);
    assert.equal(countActiveRequestFilters(emptyRequestFilterValues()), 0);

    const chips = buildActiveRequestFilterChips(filters, {
        cities: [{ id: 1, name: 'Москва' }, { id: 2, name: 'Казань' }],
        specialities: [{ id: 3, name: 'Дизайн' }],
        companies: [{ id: 10, name: 'Контур' }],
    });
    const byKey = Object.fromEntries(chips.map((chip) => [chip.key, chip]));
    assert.equal(byKey.hasNewResponses.text, 'Новые отклики: Есть новые');
    assert.equal(byKey.cityIds.text, 'Город: Москва, Казань');
    assert.equal(byKey.specialityIds.text, 'Специальность: Дизайн');
    assert.equal(byKey.companyIds.text, 'Компания: Контур');
    assert.equal(byKey.workFormats.text, 'Формат работы: Офис, Гибрид');
    assert.equal(byKey.published.text, 'Дата публикации: 01.01.2026 — 31.01.2026');
    assert.equal(byKey.created.text, 'Дата создания: 01.12.2025 — 31.12.2025');
    assert.equal(byKey.responsesCount.text, 'Количество откликов: 1 — 5');
    assert.equal(byKey.salary.text, 'Зарплата: 50000 — 90000,5 ₽');
    assert.equal(byKey.studentsNeeded.text, 'Количество мест: 1 — 3');

    const withoutCity = removeRequestFilterChip(filters, 'cityIds');
    assert.deepEqual(withoutCity.cityIds, []);
    assert.deepEqual(withoutCity.specialityIds, ['3']);
    assert.equal(countActiveRequestFilters(withoutCity), 9);

    const withoutPublished = removeRequestFilterChip(filters, 'published');
    assert.equal(withoutPublished.publishedFrom, '');
    assert.equal(withoutPublished.publishedTo, '');
    assert.equal(withoutPublished.createdFrom, '2025-12-01');

    const withoutResponses = removeRequestFilterChip(filters, 'hasNewResponses');
    assert.equal(withoutResponses.hasNewResponses, '');
    assert.equal(withoutResponses.cityIds.length, 2);
});

test('фильтры: тело запроса POST /recruitment-requests/filter собирается по правилам API', () => {
    const criteria = toRequestFilterCriteria({
        status: 'CLOSED',
        filters: filledFilters(),
        sortValue: 'title',
    });
    const body = buildRecruitmentFilterRequest(criteria);
    assert.equal(body.status, 'CLOSED');
    assert.equal(body.hasNewResponses, true);
    assert.deepEqual(body.cityIds, [1, 2]);
    assert.deepEqual(body.specialityIds, [3]);
    assert.deepEqual(body.companyIds, [10]);
    assert.deepEqual(body.workFormats, ['OFFICE', 'HYBRID']);
    assert.equal(body.publishedFrom, '2026-01-01');
    assert.equal(body.publishedTo, '2026-01-31');
    assert.equal(body.createdFrom, '2025-12-01');
    assert.equal(body.createdTo, '2025-12-31');
    assert.equal(body.responsesCountFrom, 1);
    assert.equal(body.responsesCountTo, 5);
    assert.equal(body.salaryFrom, 50000);
    assert.equal(body.salaryTo, 90000.5);
    assert.equal(body.studentsNeededFrom, 1);
    assert.equal(body.studentsNeededTo, 3);
    assert.equal(body.sortBy, 'title');
    assert.equal(body.sortDirection, 'ASC');

    const withoutNew = buildRecruitmentFilterRequest(
        toRequestFilterCriteria({ filters: { hasNewResponses: 'false' } }),
    );
    assert.equal(withoutNew.hasNewResponses, false);
    assert.equal(withoutNew.cityIds, undefined);

    const defaultSort = buildRecruitmentFilterRequest(
        toRequestFilterCriteria({ filters: emptyRequestFilterValues(), sortValue: 'default' }),
    );
    assert.deepEqual(defaultSort, {});

    const newest = buildRecruitmentFilterRequest(
        toRequestFilterCriteria({ sortValue: 'newest' }),
    );
    assert.equal(newest.sortBy, 'publishedFrom');
    assert.equal(newest.sortDirection, 'DESC');

    const updated = buildRecruitmentFilterRequest(
        toRequestFilterCriteria({ sortValue: 'updated' }),
    );
    assert.equal(updated.sortBy, 'updatedAt');
    assert.equal(updated.sortDirection, 'DESC');

    const sanitized = buildRecruitmentFilterRequest({
        status: 'DELETED',
        hasNewResponses: 'yes',
        cityIds: ['1', '1', 'bad-id', null],
        specialityIds: [],
        workFormats: ['OFFICE', 'office', 'UNKNOWN'],
        publishedFrom: '01.02.2026',
        responsesCountFrom: '3.5',
        salaryFrom: '-10',
        studentsNeededTo: '0',
        sortBy: 'unknown',
        sortDirection: 'DESC',
    });
    assert.equal(sanitized.status, undefined);
    assert.equal(sanitized.hasNewResponses, undefined);
    assert.deepEqual(sanitized.cityIds, [1, 'bad-id']);
    assert.equal(sanitized.specialityIds, undefined);
    assert.deepEqual(sanitized.workFormats, ['OFFICE']);
    assert.equal(sanitized.publishedFrom, undefined);
    assert.equal(sanitized.responsesCountFrom, undefined);
    assert.equal(sanitized.salaryFrom, undefined);
    assert.equal(sanitized.studentsNeededTo, undefined);
    assert.equal(sanitized.sortBy, undefined);
    assert.equal(sanitized.sortDirection, undefined);
});
