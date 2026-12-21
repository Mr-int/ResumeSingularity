import test from 'node:test';
import assert from 'node:assert/strict';
import {
    draftPayloadFromForm,
    emptyRequestForm,
    formFromRequest,
    payloadFromForm,
    requestFormCompletion,
    validateRequestForm,
    validateRequestFormFields,
} from '../src/entities/recruitment-request/model/recruitmentForm.js';
import { userFacingError } from '../src/shared/lib/userFacingError.js';

const futureDate = (days) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const fullForm = () => ({
    ...emptyRequestForm(),
    companyName: 'ООО Тест',
    tasks: 'Разобраться с отчётностью',
    qualificationRequirements: 'Excel',
    workConditions: 'Гибрид',
    studentCount: '2',
    specialityIds: [1, 1, 2],
    cityIds: [7],
    skillIds: [3, 3, 4],
    paid: true,
    salary: '120000',
    payPeriod: 'MONTH',
    salaryTax: 'GROSS',
    paperwork: 'LABOR_CODE',
    engagement: 'PART_TIME',
    weeklyLoad: 'H20_TO_39',
    publishedFrom: '2026-12-01T09:00',
    publishedTo: '2026-12-31T18:00',
});

test('10. черновик можно сохранить незаполненным', () => {
    const payload = draftPayloadFromForm({ ...emptyRequestForm(), studentCount: '' });

    assert.equal(payload.tasks, null);
    assert.equal(payload.studentCount, null);
    assert.deepEqual(payload.specialityIds, []);
    assert.deepEqual(payload.cityIds, []);
    assert.deepEqual(payload.skillIds, []);
    assert.equal(payload.paid, false);
    assert.equal(payload.salary, null);
    assert.equal(payload.payPeriod, null);
    assert.equal(payload.salaryTax, null);
    assert.equal(payload.paperwork, null);
});

test('11. полная заявка по-прежнему требует обязательные поля', () => {
    assert.throws(() => payloadFromForm(emptyRequestForm()), /Заполните задачи/);
    assert.throws(
        () => payloadFromForm({ ...fullForm(), cityIds: [] }),
        /Выберите хотя бы один город/,
    );
});

test('12. черновик и публикация отправляют подтверждённые новые поля', () => {
    const form = fullForm();
    const payload = payloadFromForm(form);
    const draft = draftPayloadFromForm(form);

    assert.equal(payload.companyName, 'ООО Тест');
    assert.equal(payload.studentCount, 2);
    assert.deepEqual(payload.skillIds, [3, 4]);
    assert.equal(payload.paid, true);
    assert.equal(payload.salary, 120000);
    assert.equal(payload.payPeriod, 'MONTH');
    assert.equal(payload.salaryTax, 'GROSS');
    assert.equal(payload.paperwork, 'LABOR_CODE');
    assert.equal(payload.engagement, 'PART_TIME');
    assert.equal(payload.weeklyLoad, 'H20_TO_39');
    assert.deepEqual(draft, payload);
});

test('13. зарплата не отправляется без оплаты и не бывает отрицательной', () => {
    const unpaid = payloadFromForm({ ...fullForm(), paid: false });
    assert.equal(unpaid.paid, false);
    assert.equal(unpaid.salary, null);
    assert.equal(unpaid.payPeriod, null);
    assert.equal(unpaid.salaryTax, null);

    assert.throws(
        () => payloadFromForm({ ...fullForm(), salary: '-1' }),
        /Зарплата — целое число от 0/,
    );
});

test('14. форма заявки восстанавливает новые поля из DTO', () => {
    const row = {
        id: 'request-1',
        companyName: 'ООО Тест',
        tasks: 'Задачи',
        qualificationRequirements: 'Требования',
        workConditions: 'Условия',
        studentCount: 3,
        specialityIds: [1],
        cityIds: [7],
        skillIds: [3, 4],
        paid: true,
        salary: 90000,
        payPeriod: 'HOUR',
        salaryTax: 'NET',
        paperwork: 'SELF_EMPLOYED',
        engagement: 'PROJECT_WORK',
        weeklyLoad: 'UP_TO_10',
        publishedFrom: '2026-12-01T09:00:00',
        publishedTo: '2026-12-31T18:00:00',
    };

    const form = formFromRequest(row);
    assert.equal(form.companyName, 'ООО Тест');
    assert.equal(form.paid, true);
    assert.equal(form.salary, '90000');
    assert.equal(form.payPeriod, 'HOUR');
    assert.equal(form.salaryTax, 'NET');
    assert.deepEqual(form.skillIds, [3, 4]);
    assert.equal(form.paperwork, 'SELF_EMPLOYED');
    assert.equal(form.engagement, 'PROJECT_WORK');
    assert.equal(form.weeklyLoad, 'UP_TO_10');
    assert.equal(form.publishedFrom, '2026-12-01');
});

test('15. некорректное окно публикации отклоняется до запроса', () => {
    assert.throws(
        () => draftPayloadFromForm({
            ...emptyRequestForm(),
            publishMode: 'scheduled',
            publishedFrom: '2026-12-31',
            publishedTo: '2026-12-01',
        }),
        (error) => {
            assert.match(error.message, /Начало публикации позже её конца/);
            assert.equal(error.validation, true);
            return true;
        },
    );
});

test('16. название компании обязательно только для админского создания', () => {
    const formWithoutCompany = { ...fullForm(), companyName: '   ' };

    const recruiterPayload = payloadFromForm(formWithoutCompany);
    assert.equal(recruiterPayload.companyName, null);
    assert.deepEqual(recruiterPayload.specialityIds, [1, 2]);
    assert.deepEqual(recruiterPayload.cityIds, [7]);

    assert.throws(
        () => payloadFromForm(formWithoutCompany, { requireCompanyName: true }),
        /Укажите название компании/,
    );

    // Черновик можно сохранить без компании независимо от роли.
    assert.equal(draftPayloadFromForm(formWithoutCompany).companyName, null);
});

test('17. полная заявка не отправляет пустые специальности или города', () => {
    assert.throws(
        () => payloadFromForm({ ...fullForm(), specialityIds: [] }),
        /Выберите хотя бы одну специальность/,
    );
    assert.throws(
        () => payloadFromForm({ ...fullForm(), cityIds: [] }),
        /Выберите хотя бы один город/,
    );
});

test('18. текст ошибок формы и валидации API не теряется', () => {
    let formError = null;
    try {
        payloadFromForm(emptyRequestForm());
    } catch (error) {
        formError = error;
    }
    assert.equal(
        userFacingError(formError, 'Не удалось создать заявку'),
        'Заполните задачи, требования и условия работы',
    );

    const apiError = new Error('Укажите специальности и города');
    apiError.status = 400;
    assert.equal(
        userFacingError(apiError, 'Не удалось сохранить черновик'),
        'Укажите специальности и города',
    );

    const unreadableError = new Error('HTTP error! status: 500');
    unreadableError.status = 400;
    assert.equal(
        userFacingError(unreadableError, 'Не удалось сохранить черновик'),
        'Не удалось сохранить черновик',
    );
});

const validFullForm = () => ({
    ...fullForm(),
    publishedFrom: futureDate(5),
    publishedTo: futureDate(20),
});

test('19. пофайловая валидация проверяет только обязательные поля', () => {
    const errors = validateRequestForm({ ...emptyRequestForm(), studentCount: '' });

    assert.equal(errors.tasks, 'Заполните задачи');
    assert.equal(errors.qualificationRequirements, 'Заполните требования к квалификации');
    assert.equal(errors.workConditions, 'Опишите условия работы');
    assert.equal(errors.studentCount, 'Укажите число студентов от 1');
    assert.equal(errors.specialityIds, 'Выберите хотя бы одну специальность');
    assert.equal(errors.cityIds, 'Выберите хотя бы один город');
    assert.equal(errors.companyName, undefined);
    assert.equal(errors.salary, undefined);
    assert.equal(errors.payPeriod, undefined);
    assert.equal(errors.salaryTax, undefined);
    assert.equal(errors.publishedFrom, undefined);
    assert.deepEqual(validateRequestForm(validFullForm()), {});
});

test('20. условные правила оплаты и дат сохраняются в валидации', () => {
    const invalidSalary = { ...validFullForm(), paid: true, salary: '-1' };
    assert.equal(validateRequestForm(invalidSalary).salary, 'Зарплата — целое число от 0');
    assert.equal(validateRequestForm({ ...invalidSalary, paid: false }).salary, undefined);

    const paidWithoutTerms = {
        ...validFullForm(),
        paid: true,
        payPeriod: '',
        salaryTax: '',
    };
    const paidErrors = validateRequestForm(paidWithoutTerms);
    assert.equal(paidErrors.payPeriod, 'Выберите период оплаты');
    assert.equal(paidErrors.salaryTax, 'Выберите налогообложение');

    assert.throws(
        () => payloadFromForm(paidWithoutTerms),
        /Выберите период оплаты/,
    );
    assert.throws(
        () => payloadFromForm({ ...paidWithoutTerms, payPeriod: 'MONTH' }),
        /Выберите налогообложение/,
    );
    // Черновик по-прежнему можно сохранить неполным.
    assert.equal(draftPayloadFromForm(paidWithoutTerms).payPeriod, null);
    assert.equal(draftPayloadFromForm(paidWithoutTerms).salaryTax, null);

    const unpaidErrors = validateRequestForm({ ...paidWithoutTerms, paid: false });
    assert.equal(unpaidErrors.payPeriod, undefined);
    assert.equal(unpaidErrors.salaryTax, undefined);

    const scheduled = {
        ...validFullForm(),
        publishMode: 'scheduled',
        publishedFrom: '',
        publishedTo: '',
    };
    assert.equal(validateRequestForm(scheduled).publishedFrom, 'Укажите дату начала публикации');

    const reversed = {
        ...validFullForm(),
        publishMode: 'scheduled',
        publishedFrom: futureDate(20),
        publishedTo: futureDate(5),
    };
    assert.equal(validateRequestForm(reversed).publishedTo, 'Начало публикации позже её конца');
});

test('21. индикатор заполненности учитывает только обязательные поля', () => {
    const blank = { ...emptyRequestForm(), studentCount: '' };
    assert.deepEqual(requestFormCompletion(blank), { completed: 0, total: 6, percent: 0 });

    const partial = { ...blank, tasks: 'Задача', specialityIds: [1] };
    assert.deepEqual(requestFormCompletion(partial), { completed: 2, total: 6, percent: 33 });

    const scheduled = {
        ...blank,
        publishMode: 'scheduled',
        publishedFrom: futureDate(2),
    };
    assert.deepEqual(requestFormCompletion(scheduled), { completed: 1, total: 7, percent: 14 });

    assert.deepEqual(requestFormCompletion(validFullForm()), { completed: 8, total: 8, percent: 100 });
    assert.deepEqual(
        requestFormCompletion(validFullForm(), { requireCompanyName: true }),
        { completed: 9, total: 9, percent: 100 },
    );
});

test('21a. индикатор заполненности реагирует на переключатель оплаты', () => {
    const withoutPaymentTerms = {
        ...validFullForm(),
        paid: true,
        payPeriod: '',
        salaryTax: '',
    };
    assert.deepEqual(
        requestFormCompletion(withoutPaymentTerms),
        { completed: 6, total: 8, percent: 75 },
    );

    assert.deepEqual(
        requestFormCompletion({ ...withoutPaymentTerms, paid: false }),
        { completed: 6, total: 6, percent: 100 },
    );

    const blankPaid = { ...emptyRequestForm(), studentCount: '', paid: true };
    assert.deepEqual(requestFormCompletion(blankPaid), { completed: 0, total: 8, percent: 0 });

    const filledPaid = {
        ...blankPaid,
        payPeriod: 'HOUR',
        salaryTax: 'NET',
    };
    assert.deepEqual(requestFormCompletion(filledPaid), { completed: 2, total: 8, percent: 25 });
});

test('22. payPeriod=PROJECT требует проектный формат сотрудничества', () => {
    const payload = payloadFromForm({
        ...fullForm(),
        payPeriod: 'PROJECT',
        cooperationFormat: 'VACANCY',
    });
    assert.equal(payload.payPeriod, 'PROJECT');
    assert.equal(payload.cooperationFormat, 'SEMESTER_PROJECT');

    const draft = draftPayloadFromForm({
        ...emptyRequestForm(),
        payPeriod: 'PROJECT',
        cooperationFormat: 'INTERNSHIP',
    });
    assert.equal(draft.cooperationFormat, 'SEMESTER_PROJECT');

    const preserved = payloadFromForm({
        ...fullForm(),
        payPeriod: 'PROJECT',
        cooperationFormat: 'SEMESTER_PROJECT',
    });
    assert.equal(preserved.cooperationFormat, 'SEMESTER_PROJECT');

    const monthly = payloadFromForm({
        ...fullForm(),
        payPeriod: 'MONTH',
        cooperationFormat: 'VACANCY',
    });
    assert.equal(monthly.cooperationFormat, 'VACANCY');
});

test('23. оплата форматируется с учётом периода и налога', async () => {
    const { requestSalaryText } = await import('../src/entities/recruitment-request/lib/requestUtils.js');
    assert.equal(
        requestSalaryText({ paid: true, salary: 120000, payPeriod: 'MONTH', salaryTax: 'GROSS' }),
        '120 000 ₽/мес · до вычета налогов',
    );
    assert.equal(
        requestSalaryText({ paid: true, salary: 1000, payPeriod: 'HOUR', salaryTax: 'NET' }),
        '1 000 ₽/час · на руки',
    );
    assert.equal(
        requestSalaryText({ paid: true, salary: 50000, payPeriod: 'PROJECT' }),
        '50 000 ₽/проект',
    );
    assert.equal(
        requestSalaryText({ paid: true, salary: 50000 }),
        '50 000 ₽/мес',
    );
    assert.equal(requestSalaryText({ paid: false, salary: 50000 }), 'Без оплаты');
});

test('24. при включённой оплате период и налог обязательны, но необязательны без оплаты', () => {
    const base = { ...validFullForm(), paid: true };

    const emptyErrors = validateRequestForm({ ...base, payPeriod: '', salaryTax: '' });
    assert.equal(emptyErrors.payPeriod, 'Выберите период оплаты');
    assert.equal(emptyErrors.salaryTax, 'Выберите налогообложение');

    const filledErrors = validateRequestForm({ ...base, payPeriod: 'HOUR', salaryTax: 'NET' });
    assert.equal(filledErrors.payPeriod, undefined);
    assert.equal(filledErrors.salaryTax, undefined);

    const noPaidErrors = validateRequestForm({ ...base, paid: false, payPeriod: '', salaryTax: '' });
    assert.equal(noPaidErrors.payPeriod, undefined);
    assert.equal(noPaidErrors.salaryTax, undefined);
});

test('25. перепроверка после изменения возвращает только исправленные поля', () => {
    const form = { ...emptyRequestForm(), studentCount: '' };
    const initial = validateRequestForm(form);
    assert.ok(initial.tasks);
    assert.ok(initial.specialityIds);

    // Пробелы не исправляют обязательное текстовое поле.
    const stillBlank = validateRequestFormFields(['tasks'], { ...form, tasks: '   ' });
    assert.equal(stillBlank.tasks, 'Заполните задачи');

    const fixed = validateRequestFormFields(
        Object.keys(initial),
        { ...form, tasks: 'Собрать лендинг', specialityIds: [1] },
    );
    assert.equal(fixed.tasks, undefined);
    assert.equal(fixed.specialityIds, undefined);
    assert.equal(fixed.cityIds, 'Выберите хотя бы один город');
    assert.equal(fixed.qualificationRequirements, 'Заполните требования к квалификации');
});
