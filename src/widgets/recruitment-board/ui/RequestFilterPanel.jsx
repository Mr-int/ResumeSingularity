import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { localDateString } from '../../../shared/lib/dates.js';
import {
    WORK_FORMAT_OPTIONS,
    emptyRequestFilterValues,
    validateRequestFilters,
} from '../../../entities/recruitment-request/index.js';
import { DateRangeField, FilterField, NumberRangeField } from './RequestFilterFields.jsx';
import RequestFilterMultiSelect from './RequestFilterMultiSelect.jsx';

const cloneFilterValues = (source) => {
    const values = { ...emptyRequestFilterValues(), ...(source || {}) };
    return {
        ...values,
        cityIds: [...(values.cityIds || [])],
        specialityIds: [...(values.specialityIds || [])],
        companyIds: [...(values.companyIds || [])],
        workFormats: [...(values.workFormats || [])],
    };
};

const CloseIcon = () => (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
        <path d="m5 5 10 10M15 5 5 15" />
    </svg>
);

const RequestFilterPanel = ({
    status = '',
    filters,
    cities = [],
    specialities = [],
    companies = [],
    onApply,
    onReset,
    onClose,
}) => {
    const [draft, setDraft] = useState(() => cloneFilterValues(filters));
    const panelRef = useRef(null);
    const panelTitleId = useId();
    const today = useMemo(() => localDateString(), []);
    const errors = useMemo(() => validateRequestFilters(draft), [draft]);
    const hasErrors = Object.keys(errors).length > 0;
    const publishDateDisabled = status === 'DRAFT';
    const selectedWorkFormats = draft.workFormats || [];

    useEffect(() => {
        const body = document.body;
        const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
        const previousOverflow = body.style.overflow;
        const previousPaddingRight = body.style.paddingRight;
        body.style.overflow = 'hidden';
        if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;
        return () => {
            body.style.overflow = previousOverflow;
            body.style.paddingRight = previousPaddingRight;
        };
    }, []);

    useEffect(() => {
        panelRef.current?.focus({ preventScroll: true });
    }, []);

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key !== 'Escape') return;
            if (document.querySelector('.birthDatePicker__popover')) return;
            onClose?.();
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    const setField = (key, value) => {
        setDraft((current) => ({ ...current, [key]: value }));
    };

    const toggleArrayField = (key, value) => {
        setDraft((current) => {
            const list = current[key] || [];
            const exists = list.some((item) => String(item) === String(value));
            return {
                ...current,
                [key]: exists
                    ? list.filter((item) => String(item) !== String(value))
                    : [...list, value],
            };
        });
    };

    return (
        <>
            <div
                className="requestsPage__filterBackdrop"
                aria-hidden="true"
                onMouseDown={(event) => {
                    event.preventDefault();
                    onClose?.();
                }}
            />
            <form
                id="requests-filter-panel"
                className="requestsPage__filterPanel"
                role="dialog"
                aria-modal="true"
                aria-labelledby={panelTitleId}
                ref={panelRef}
                tabIndex={-1}
                onSubmit={(event) => {
                    event.preventDefault();
                    if (!hasErrors) onApply?.(cloneFilterValues(draft));
                }}
            >
                <span className="requestsPage__sheetHandle" aria-hidden="true" />
                <div className="requestsPage__filterPanelHead">
                    <h2 id={panelTitleId} className="requestsPage__filterPanelTitle">Фильтры</h2>
                    <button
                        type="button"
                        className="requestsPage__filterClose"
                        aria-label="Закрыть фильтры"
                        onClick={onClose}
                    >
                        <CloseIcon />
                    </button>
                </div>

                <div className="requestsPage__filterBody">
                    <section className="requestsPage__filterSection" aria-labelledby={`${panelTitleId}-main`}>
                        <h3 id={`${panelTitleId}-main`} className="requestsPage__filterSectionTitle">Основное</h3>
                        <div className="requestsPage__filterFields">
                            <RequestFilterMultiSelect
                                id="requests-filter-city"
                                label="Город"
                                placeholder="Любой город"
                                searchPlaceholder="Поиск города"
                                options={cities}
                                value={draft.cityIds}
                                onChange={(next) => setField('cityIds', next)}
                            />
                            <RequestFilterMultiSelect
                                id="requests-filter-speciality"
                                label="Специальность"
                                placeholder="Любая специальность"
                                searchPlaceholder="Поиск специальности"
                                options={specialities}
                                value={draft.specialityIds}
                                onChange={(next) => setField('specialityIds', next)}
                            />
                            <RequestFilterMultiSelect
                                id="requests-filter-company"
                                label="Компания"
                                placeholder="Любая компания"
                                searchPlaceholder="Поиск компании"
                                options={companies}
                                value={draft.companyIds}
                                onChange={(next) => setField('companyIds', next)}
                            />
                            <FilterField label="Формат работы">
                                <div
                                    className="requestsPage__formatChips"
                                    role="group"
                                    aria-label="Формат работы"
                                >
                                    {WORK_FORMAT_OPTIONS.map((item) => {
                                        const selected = selectedWorkFormats
                                            .some((format) => String(format) === item.id);
                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                className={`requestsPage__formatChip${selected ? ' is-selected' : ''}`}
                                                aria-pressed={selected}
                                                onClick={() => toggleArrayField('workFormats', item.id)}
                                            >
                                                {item.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </FilterField>
                        </div>
                    </section>

                    <section className="requestsPage__filterSection" aria-labelledby={`${panelTitleId}-dates`}>
                        <h3 id={`${panelTitleId}-dates`} className="requestsPage__filterSectionTitle">Период</h3>
                        <div className="requestsPage__filterFields">
                            <DateRangeField
                                label="Дата публикации"
                                fromKey="publishedFrom"
                                toKey="publishedTo"
                                filters={draft}
                                errors={errors}
                                onChange={setField}
                                disabled={publishDateDisabled}
                                hint="Недоступно для черновиков"
                                initialDate={today}
                            />
                            <DateRangeField
                                label="Дата создания"
                                fromKey="createdFrom"
                                toKey="createdTo"
                                filters={draft}
                                errors={errors}
                                onChange={setField}
                                initialDate={today}
                            />
                        </div>
                    </section>

                    <section className="requestsPage__filterSection" aria-labelledby={`${panelTitleId}-numbers`}>
                        <h3 id={`${panelTitleId}-numbers`} className="requestsPage__filterSectionTitle">
                            Количество и оплата
                        </h3>
                        <div className="requestsPage__filterFields">
                            <NumberRangeField
                                label="Количество откликов"
                                fromKey="responsesCountFrom"
                                toKey="responsesCountTo"
                                filters={draft}
                                errors={errors}
                                onChange={setField}
                            />
                            <NumberRangeField
                                label="Зарплата"
                                fromKey="salaryFrom"
                                toKey="salaryTo"
                                filters={draft}
                                errors={errors}
                                onChange={setField}
                                suffix="₽"
                            />
                            <NumberRangeField
                                label="Количество мест"
                                fromKey="studentsNeededFrom"
                                toKey="studentsNeededTo"
                                filters={draft}
                                errors={errors}
                                onChange={setField}
                                fromPlaceholder="От 1"
                            />
                        </div>
                    </section>
                </div>

                <div className="requestsPage__filterFoot">
                    <button
                        type="button"
                        className="ds-button ds-button--secondary requestsPage__filterReset"
                        onClick={onReset}
                    >
                        Сбросить
                    </button>
                    <button
                        type="submit"
                        className="ds-button ds-button--primary requestsPage__filterApply"
                        disabled={hasErrors}
                        title={hasErrors ? 'Исправьте ошибки в фильтрах' : undefined}
                    >
                        Применить
                    </button>
                </div>
            </form>
        </>
    );
};

export default RequestFilterPanel;
