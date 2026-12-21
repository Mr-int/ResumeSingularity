import { useId } from 'react';
import {
    COOPERATION_FORMAT,
    ENGAGEMENT,
    PAPERWORK,
    PAY_PERIOD,
    PROJECT_COOPERATION_FORMAT,
    SALARY_TAX,
    WEEKLY_LOAD,
} from '../../../entities/recruitment-request/index.js';
import { DateTimePicker } from '../../../entities/recruitment-request/index.js';
import { requestFormCompletion } from '../../../entities/recruitment-request/index.js';
import './requestForm.css';

function toggleId(ids, id) {
    const value = Number(id);
    if (!Number.isInteger(value) || value <= 0) return ids;
    const next = Array.isArray(ids) ? ids.map(Number) : [];
    if (next.includes(value)) return next.filter((item) => item !== value);
    return [...next, value];
}

function studentCountNumber(value) {
    const text = String(value ?? '').trim();
    if (!text) return null;
    const amount = Number(text);
    return Number.isInteger(amount) ? amount : null;
}

function stepStudentCount(value, delta) {
    const current = studentCountNumber(value);
    if (!Number.isInteger(current) || current < 1) return '1';
    return String(Math.max(1, current + delta));
}

const RecruitmentRequestForm = ({
    form,
    onChange,
    specialities = [],
    cities = [],
    skills = [],
    disabled = false,
    actions = null,
    error = '',
    notice = '',
    errors = {},
    allowIncomplete = false,
    companyReadOnly = false,
    companyHint = '',
    requireCompanyName = false,
}) => {
    const base = useId();
    const fieldId = (name) => `${base}-${name}`;
    const fieldErrorId = (name) => `${base}-${name}-error`;
    const set = (patch) => onChange({ ...form, ...patch });

    const selectedSpecialities = Array.isArray(form.specialityIds) ? form.specialityIds.map(Number) : [];
    const selectedCities = Array.isArray(form.cityIds) ? form.cityIds.map(Number) : [];
    const selectedSkills = Array.isArray(form.skillIds) ? form.skillIds.map(Number) : [];
    const paid = form.paid === true;
    const requiredSuffix = allowIncomplete ? '' : ' *';
    const completion = requestFormCompletion(form, { requireCompanyName });
    const countValue = studentCountNumber(form.studentCount);
    const canDecrementCount = Number.isInteger(countValue) && countValue > 1;

    const fieldError = (name) => (errors[name] ? (
        <span className="requestForm__fieldError" id={fieldErrorId(name)} role="alert">
            {errors[name]}
        </span>
    ) : null);

    const selectField = (name, label, options, {
        required = false,
        placeholder = 'Не указано',
        extraHint = '',
        hint = '',
        fieldDisabled = false,
        onChange = null,
    } = {}) => (
        <div className="requestForm__field">
            <label className="requestForm__label" htmlFor={fieldId(name)}>
                {label}
                {required ? requiredSuffix : ''}
                {extraHint ? <span className="requestForm__optional"> {extraHint}</span> : null}
            </label>
            <div className="requestForm__selectWrap">
                <select
                    id={fieldId(name)}
                    disabled={disabled || fieldDisabled}
                    value={form[name] ?? ''}
                    aria-invalid={errors[name] ? 'true' : undefined}
                    aria-describedby={errors[name] ? fieldErrorId(name) : undefined}
                    onChange={(event) => {
                        if (onChange) {
                            onChange(event.target.value);
                            return;
                        }
                        set({ [name]: event.target.value });
                    }}
                >
                    <option value="">{placeholder}</option>
                    {Object.entries(options).map(([id, optionLabel]) => (
                        <option key={id} value={id}>{optionLabel}</option>
                    ))}
                </select>
                <span className="requestForm__chevron" aria-hidden="true" />
            </div>
            {hint ? <span className="requestForm__optional">{hint}</span> : null}
            {fieldError(name)}
        </div>
    );

    const salaryPeriodUnits = { HOUR: 'час', DAY: 'день', MONTH: 'мес', PROJECT: 'проект' };
    const salaryLabel = form.payPeriod && salaryPeriodUnits[form.payPeriod]
        ? `Зарплата, ₽/${salaryPeriodUnits[form.payPeriod]}`
        : 'Зарплата, ₽';

    const chipGroup = (name, label, items, selected) => (
        <div className="requestForm__field">
            <span className="requestForm__label" id={fieldId(name)}>
                {label}
            </span>
            {items.length > 0 ? (
                <div
                    className="requestForm__chips"
                    role="group"
                    aria-labelledby={fieldId(name)}
                    aria-invalid={errors[`${name}Ids`] ? 'true' : undefined}
                    aria-describedby={errors[`${name}Ids`] ? fieldErrorId(`${name}Ids`) : undefined}
                >
                    {items.map((item) => {
                        const id = Number(item.id);
                        const pressed = selected.includes(id);
                        return (
                            <button
                                key={item.id}
                                type="button"
                                className="requestForm__chip"
                                aria-pressed={pressed}
                                disabled={disabled}
                                onClick={() => set({ [`${name}Ids`]: toggleId(selected, item.id) })}
                            >
                                {item.name}
                            </button>
                        );
                    })}
                </div>
            ) : null}
            {fieldError(`${name}Ids`)}
        </div>
    );

    return (
        <div className="requestForm">
            <div className="requestForm__layout">
                <section className="requestForm__panel" aria-label="Данные заявки">
                    <section className="requestForm__section">
                        <h2 className="requestForm__sectionTitle">
                            Основная информация
                            <span className="requestForm__required">
                                {allowIncomplete ? '(можно заполнить позже)' : '(*обязательные)'}
                            </span>
                        </h2>
                        <div className="requestForm__fields">
                            <div className="requestForm__field">
                                <label className="requestForm__label" htmlFor={fieldId('company')}>
                                    Название заявки
                                    {companyReadOnly ? null : requiredSuffix}
                                </label>
                                <input
                                    id={fieldId('company')}
                                    type="text"
                                    maxLength={255}
                                    placeholder="Например, ООО «Ромашка»"
                                    disabled={disabled}
                                    value={form.companyName ?? ''}
                                    aria-invalid={errors.companyName ? 'true' : undefined}
                                    aria-describedby={errors.companyName ? fieldErrorId('companyName') : undefined}
                                    onChange={(event) => set({ companyName: event.target.value })}
                                />
                                {companyReadOnly ? (
                                    <span className="requestForm__optional">
                                        {companyHint || 'Название компании берётся из профиля работодателя.'}
                                    </span>
                                ) : null}
                                {fieldError('companyName')}
                            </div>

                            {selectField('cooperationFormat', 'Формат сотрудничества', COOPERATION_FORMAT, {
                                hint: form.payPeriod === 'PROJECT'
                                    ? 'Для оплаты за проект используется формат «Проект на семестр».'
                                    : '',
                                onChange: (value) => {
                                    const patch = { cooperationFormat: value };
                                    if (form.payPeriod === 'PROJECT' && value !== PROJECT_COOPERATION_FORMAT) {
                                        patch.payPeriod = '';
                                    }
                                    set(patch);
                                },
                            })}

                            <div className="requestForm__field">
                                <label className="requestForm__label" htmlFor={fieldId('count')}>
                                    Сколько студентов нужно{requiredSuffix}
                                </label>
                                <div className="requestForm__countControl">
                                    <button
                                        type="button"
                                        className="requestForm__countButton"
                                        aria-label="Уменьшить количество студентов"
                                        disabled={disabled || !canDecrementCount}
                                        onClick={() => set({ studentCount: stepStudentCount(form.studentCount, -1) })}
                                    >
                                        −
                                    </button>
                                    <input
                                        id={fieldId('count')}
                                        type="number"
                                        min="1"
                                        step="1"
                                        disabled={disabled}
                                        value={form.studentCount ?? ''}
                                        aria-invalid={errors.studentCount ? 'true' : undefined}
                                        aria-describedby={errors.studentCount ? fieldErrorId('studentCount') : undefined}
                                        onChange={(event) => set({ studentCount: event.target.value })}
                                    />
                                    <button
                                        type="button"
                                        className="requestForm__countButton"
                                        aria-label="Увеличить количество студентов"
                                        disabled={disabled}
                                        onClick={() => set({ studentCount: stepStudentCount(form.studentCount, 1) })}
                                    >
                                        +
                                    </button>
                                </div>
                                {fieldError('studentCount')}
                            </div>

                            {chipGroup('speciality', `Специальности${requiredSuffix}`, specialities, selectedSpecialities)}
                            {chipGroup('city', `Города${requiredSuffix}`, cities, selectedCities)}
                        </div>
                    </section>

                    <section className="requestForm__section">
                        <h2 className="requestForm__sectionTitle">О проекте и задачах</h2>
                        <p className="requestForm__sectionHint">
                            Опишите задачу простыми словами — так студенту проще понять, подходит ли ему заявка.
                        </p>
                        <div className="requestForm__fields">
                            <div className="requestForm__field">
                                <label className="requestForm__label" htmlFor={fieldId('tasks')}>
                                    Задачи{requiredSuffix}
                                </label>
                                <textarea
                                    id={fieldId('tasks')}
                                    rows={5}
                                    disabled={disabled}
                                    placeholder="Например: собрать лендинг на React, настроить адаптивную вёрстку и подключить формы."
                                    value={form.tasks}
                                    aria-invalid={errors.tasks ? 'true' : undefined}
                                    aria-describedby={errors.tasks ? fieldErrorId('tasks') : undefined}
                                    onChange={(event) => set({ tasks: event.target.value })}
                                />
                                {fieldError('tasks')}
                            </div>
                            <div className="requestForm__field">
                                <label className="requestForm__label" htmlFor={fieldId('extra')}>
                                    Прочая информация
                                </label>
                                <textarea
                                    id={fieldId('extra')}
                                    rows={3}
                                    disabled={disabled}
                                    placeholder="Дополнительные детали: оборудование, формат встреч, особенности проекта."
                                    value={form.extraInfo}
                                    onChange={(event) => set({ extraInfo: event.target.value })}
                                />
                            </div>
                        </div>
                    </section>

                    <section className="requestForm__section">
                        <h2 className="requestForm__sectionTitle">Требования к кандидату</h2>
                        <div className="requestForm__fields">
                            <div className="requestForm__field">
                                <label className="requestForm__label" htmlFor={fieldId('qual')}>
                                    Требования к квалификации{requiredSuffix}
                                </label>
                                <textarea
                                    id={fieldId('qual')}
                                    rows={5}
                                    disabled={disabled}
                                    placeholder="Например: уверенный HTML/CSS, базовый JavaScript, опыт учебных проектов."
                                    value={form.qualificationRequirements}
                                    aria-invalid={errors.qualificationRequirements ? 'true' : undefined}
                                    aria-describedby={errors.qualificationRequirements ? fieldErrorId('qualificationRequirements') : undefined}
                                    onChange={(event) => set({ qualificationRequirements: event.target.value })}
                                />
                                {fieldError('qualificationRequirements')}
                            </div>

                            {chipGroup('skill', 'Навыки', skills, selectedSkills)}
                        </div>
                    </section>

                    <section className="requestForm__section">
                        <h2 className="requestForm__sectionTitle">Условия сотрудничества</h2>
                        <div className="requestForm__fields">
                            <div className="requestForm__field">
                                <span className="requestForm__label">Оплата</span>
                                <div className="requestForm__toggleLine">
                                    <button
                                        type="button"
                                        className="requestForm__toggle"
                                        role="switch"
                                        aria-checked={paid}
                                        aria-label="Оплачивается"
                                        disabled={disabled}
                                        onClick={() => set({
                                            paid: !paid,
                                            salary: !paid ? form.salary : '',
                                            payPeriod: !paid ? form.payPeriod : '',
                                            salaryTax: !paid ? form.salaryTax : '',
                                        })}
                                    />
                                    <span>Оплачивается</span>
                                </div>
                            </div>
                            <div className="requestForm__row requestForm__row--three">
                                <div className="requestForm__field">
                                    <label className="requestForm__label" htmlFor={fieldId('salary')}>
                                        {salaryLabel}
                                    </label>
                                    <input
                                        id={fieldId('salary')}
                                        type="number"
                                        min="0"
                                        step="1"
                                        disabled={disabled || !paid}
                                        value={form.salary ?? ''}
                                        aria-invalid={errors.salary ? 'true' : undefined}
                                        aria-describedby={errors.salary ? fieldErrorId('salary') : undefined}
                                        onChange={(event) => set({ salary: event.target.value })}
                                    />
                                    {fieldError('salary')}
                                </div>
                                {selectField('payPeriod', 'Период оплаты', PAY_PERIOD, {
                                    placeholder: 'Не указан',
                                    fieldDisabled: !paid,
                                    onChange: (value) => {
                                        const patch = { payPeriod: value };
                                        if (value === 'PROJECT') {
                                            patch.cooperationFormat = PROJECT_COOPERATION_FORMAT;
                                        }
                                        set(patch);
                                    },
                                })}
                                {selectField('salaryTax', 'Налогообложение', SALARY_TAX, {
                                    placeholder: 'Не указано',
                                    fieldDisabled: !paid,
                                })}
                            </div>
                            {selectField('weeklyLoad', 'Нагрузка в неделю', WEEKLY_LOAD)}
                            {selectField('paperwork', 'Оформление', PAPERWORK)}
                            {selectField('engagement', 'Занятость', ENGAGEMENT, { placeholder: 'Любая' })}
                            <div className="requestForm__field">
                                <label className="requestForm__label" htmlFor={fieldId('work')}>
                                    Условия работы{requiredSuffix}
                                </label>
                                <textarea
                                    id={fieldId('work')}
                                    rows={4}
                                    disabled={disabled}
                                    placeholder="Например: гибрид, 3 дня в офисе, гибкое начало дня, наставник на проекте."
                                    value={form.workConditions}
                                    aria-invalid={errors.workConditions ? 'true' : undefined}
                                    aria-describedby={errors.workConditions ? fieldErrorId('workConditions') : undefined}
                                    onChange={(event) => set({ workConditions: event.target.value })}
                                />
                                {fieldError('workConditions')}
                            </div>
                            <div className="requestForm__field">
                                <label className="requestForm__label" htmlFor={fieldId('schedule')}>
                                    Сроки работы
                                </label>
                                <textarea
                                    id={fieldId('schedule')}
                                    rows={3}
                                    disabled={disabled}
                                    placeholder="Например: старт в январе, загрузка 20 часов в неделю, проект на 3 месяца."
                                    value={form.scheduleNote}
                                    onChange={(event) => set({ scheduleNote: event.target.value })}
                                />
                            </div>
                        </div>
                    </section>
                </section>

                <aside className="requestForm__panel requestForm__publication" aria-label="Публикация заявки">
                    <h2 className="requestForm__pubTitle">
                        Публикация
                        <span
                            className="requestForm__info"
                            title="Заявка будет видна студентам в выбранный период."
                        >
                            i
                        </span>
                    </h2>
                    <div className="requestForm__publishControl">
                        <span className="requestForm__dateLabel">Когда опубликовать</span>
                        <div className="requestForm__segmented" role="group" aria-label="Когда опубликовать">
                            <button
                                type="button"
                                className="requestForm__segment"
                                aria-pressed={form.publishMode !== 'scheduled'}
                                disabled={disabled}
                                onClick={() => set({ publishMode: 'now' })}
                            >
                                Сейчас
                            </button>
                            <button
                                type="button"
                                className="requestForm__segment"
                                aria-pressed={form.publishMode === 'scheduled'}
                                disabled={disabled}
                                onClick={() => set({ publishMode: 'scheduled' })}
                            >
                                Запланировать
                            </button>
                        </div>
                        <p className="requestForm__dateNow">
                            {form.publishMode === 'scheduled'
                                ? 'Заявка станет видна студентам с выбранного момента.'
                                : 'Заявка станет видна студентам сразу после сохранения.'}
                        </p>
                    </div>
                    {form.publishMode === 'scheduled' ? (
                        <div className="requestForm__dateGroup">
                            <label className="requestForm__dateLabel" htmlFor={fieldId('from')}>
                                Начало публикации
                            </label>
                            <DateTimePicker
                                id={fieldId('from')}
                                value={form.publishedFrom}
                                placeholder="Выберите дату начала"
                                disabled={disabled}
                                invalid={Boolean(errors.publishedFrom)}
                                describedBy={errors.publishedFrom ? fieldErrorId('publishedFrom') : ''}
                                onChange={(value) => set({ publishedFrom: value })}
                            />
                            {fieldError('publishedFrom')}
                        </div>
                    ) : null}
                    <div className="requestForm__dateGroup">
                        <label className="requestForm__dateLabel" htmlFor={fieldId('to')}>
                            Дата окончания публикации
                        </label>
                        <DateTimePicker
                            id={fieldId('to')}
                            value={form.publishedTo}
                            disabled={disabled}
                            invalid={Boolean(errors.publishedTo)}
                            describedBy={errors.publishedTo ? fieldErrorId('publishedTo') : ''}
                            minDate={form.publishMode === 'scheduled' ? form.publishedFrom?.slice(0, 10) || '' : ''}
                            placeholder="Выберите последний день"
                            onChange={(value) => set({ publishedTo: value })}
                        />
                        <span className="requestForm__dateHint">
                            Необязательно. В выбранную дату заявка доступна до конца дня.
                        </span>
                        {fieldError('publishedTo')}
                    </div>

                    <p className="requestForm__publicationHint">
                        Карточка подписывается названием компании. У работодателя оно берётся
                        из профиля, у администратора указывается в заявке.
                        {allowIncomplete
                            ? ' Черновик можно сохранить неполным — обязательные поля проверим при публикации.'
                            : ' Поля со звёздочкой обязательны для публикации; черновик можно сохранить неполным.'}
                    </p>
                    <div className="requestForm__completion">
                        <div className="requestForm__completionHead">
                            <span className="requestForm__completionLabel">Заполнено</span>
                            <span className="requestForm__completionValue">{completion.percent}%</span>
                        </div>
                        <div
                            className="requestForm__completionTrack"
                            role="progressbar"
                            aria-label="Заполненность заявки"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={completion.percent}
                        >
                            <span
                                className="requestForm__completionBar"
                                style={{ width: `${completion.percent}%` }}
                            />
                        </div>
                    </div>
                    {actions ? <div className="requestForm__actions">{actions}</div> : null}
                    {error ? <p className="requestForm__error" role="alert">{error}</p> : null}
                    {notice ? <p className="requestForm__notice" role="status">{notice}</p> : null}
                </aside>
            </div>
        </div>
    );
};

export default RecruitmentRequestForm;
