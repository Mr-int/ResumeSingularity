import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import BirthDatePicker from '../../../shared/ui/date-picker/BirthDatePicker.jsx';
import { localDateString } from '../../../shared/lib/dates.js';
import {
    WORK_FORMAT_OPTIONS,
    emptyRequestFilterValues,
    validateRequestFilters,
} from '../../../entities/recruitment-request/index.js';

const FILTER_MIN_YEAR = 2000;
const FILTER_MAX_YEAR = new Date().getFullYear() + 5;
const FILTER_MIN_DATE = `${FILTER_MIN_YEAR}-01-01`;
const FILTER_MAX_DATE = `${FILTER_MAX_YEAR}-12-31`;

const cloneFilterValues = (source) => {
    const merged = { ...emptyRequestFilterValues(), ...(source || {}) };
    return {
        ...merged,
        cityIds: [...(merged.cityIds || [])],
        specialityIds: [...(merged.specialityIds || [])],
        companyIds: [...(merged.companyIds || [])],
        workFormats: [...(merged.workFormats || [])],
    };
};

const ChevronIcon = () => (
    <svg width="12" height="7" viewBox="0 0 14 8" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m1 1 6 6 6-6" />
    </svg>
);

const CloseIcon = () => (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
        <path d="m5 5 10 10M15 5 5 15" />
    </svg>
);

const SearchIcon = () => (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        <circle cx="9" cy="9" r="5.5" />
        <path d="m13.2 13.2 3.8 3.8" />
    </svg>
);

const CheckIcon = () => (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m3 8 3.5 3.5L13 4.5" />
    </svg>
);

const MultiSelect = ({
    id,
    label,
    placeholder,
    searchPlaceholder,
    options = [],
    value = [],
    onChange,
}) => {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [menuStyle, setMenuStyle] = useState(null);
    const rootRef = useRef(null);
    const triggerRef = useRef(null);
    const menuRef = useRef(null);

    const closeMenu = useCallback((restoreFocus = false) => {
        setOpen(false);
        setQuery('');
        if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
    }, []);

    useEffect(() => {
        if (!open) {
            setMenuStyle(null);
            return undefined;
        }

        const updateMenuPosition = () => {
            const trigger = triggerRef.current;
            if (!trigger) return;
            const rect = trigger.getBoundingClientRect();
            const margin = 12;
            const gap = 6;
            const viewportWidth = window.innerWidth;
            const viewportHeight = window.innerHeight;
            const width = Math.min(Math.max(rect.width, 220), viewportWidth - margin * 2);
            const left = Math.max(margin, Math.min(rect.left, viewportWidth - width - margin));
            const spaceBelow = viewportHeight - rect.bottom - gap - margin;
            const spaceAbove = rect.top - gap - margin;
            const openUp = spaceBelow < 240 && spaceAbove > spaceBelow;
            const available = Math.max(100, openUp ? spaceAbove : spaceBelow);
            const maxHeight = Math.min(300, available);
            const next = openUp
                ? {
                    left,
                    width,
                    maxHeight,
                    bottom: Math.max(margin, viewportHeight - rect.top + gap),
                }
                : {
                    left,
                    width,
                    maxHeight,
                    top: Math.min(
                        Math.max(margin, rect.bottom + gap),
                        viewportHeight - margin - Math.min(140, maxHeight),
                    ),
                };
            setMenuStyle((current) => {
                if (!current) return next;
                const keys = ['left', 'top', 'bottom', 'width', 'maxHeight'];
                return keys.every((key) => current[key] === next[key]) ? current : next;
            });
        };

        updateMenuPosition();
        window.addEventListener('resize', updateMenuPosition);
        window.addEventListener('scroll', updateMenuPosition, true);
        return () => {
            window.removeEventListener('resize', updateMenuPosition);
            window.removeEventListener('scroll', updateMenuPosition, true);
        };
    }, [open]);

    useEffect(() => {
        if (!open) return undefined;

        const handlePointerDown = (event) => {
            const target = event.target;
            if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
            closeMenu();
        };
        const handleKeyDown = (event) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            closeMenu(true);
        };

        document.addEventListener('pointerdown', handlePointerDown, true);
        document.addEventListener('keydown', handleKeyDown, true);
        return () => {
            document.removeEventListener('pointerdown', handlePointerDown, true);
            document.removeEventListener('keydown', handleKeyDown, true);
        };
    }, [open, closeMenu]);

    const normalizedOptions = useMemo(() => (
        (Array.isArray(options) ? options : [])
            .filter((item) => item?.id != null)
            .map((item) => ({
                id: String(item.id),
                name: String(item.name || item.title || `ID ${item.id}`),
            }))
    ), [options]);

    const selectedIds = useMemo(
        () => new Set((Array.isArray(value) ? value : []).map((item) => String(item))),
        [value],
    );

    const selectedNames = useMemo(
        () => normalizedOptions
            .filter((item) => selectedIds.has(item.id))
            .map((item) => item.name),
        [normalizedOptions, selectedIds],
    );

    const filteredOptions = useMemo(() => {
        const needle = query.trim().toLowerCase();
        if (!needle) return normalizedOptions;
        return normalizedOptions.filter((item) => item.name.toLowerCase().includes(needle));
    }, [normalizedOptions, query]);

    const displayValue = selectedNames.length
        ? selectedNames.join(', ')
        : selectedIds.size
            ? `Выбрано: ${selectedIds.size}`
            : '';

    const toggleOption = (optionId) => {
        const current = Array.isArray(value) ? value : [];
        const exists = selectedIds.has(optionId);
        const next = exists
            ? current.filter((item) => String(item) !== optionId)
            : [...current, optionId];
        onChange?.(next);
    };

    return (
        <div className="requestsPage__filterField" ref={rootRef}>
            <span className="requestsPage__filterLabel" id={`${id}-label`}>{label}</span>
            <button
                ref={triggerRef}
                type="button"
                id={id}
                className={`requestsPage__multiTrigger${open ? ' is-open' : ''}${displayValue ? ' has-value' : ''}`}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-labelledby={`${id}-label ${id}-value`}
                aria-controls={open ? `${id}-menu` : undefined}
                onClick={() => {
                    if (open) closeMenu();
                    else setOpen(true);
                }}
            >
                <span
                    id={`${id}-value`}
                    className={`requestsPage__multiValue${displayValue ? '' : ' is-placeholder'}`}
                    title={displayValue || placeholder}
                >
                    {displayValue || placeholder}
                </span>
                <span className="requestsPage__multiChevron" aria-hidden="true"><ChevronIcon /></span>
            </button>

            {open && menuStyle ? createPortal(
                <div
                    ref={menuRef}
                    id={`${id}-menu`}
                    className="requestsPage__multiMenu"
                    style={menuStyle}
                >
                    <div className="requestsPage__multiSearchWrap">
                        <span className="requestsPage__multiSearchIcon" aria-hidden="true">
                            <SearchIcon />
                        </span>
                        <input
                            type="search"
                            className="requestsPage__multiSearch"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder={searchPlaceholder}
                            aria-label={`Поиск: ${label}`}
                            autoFocus
                        />
                    </div>
                    <div
                        className="requestsPage__multiList"
                        role="listbox"
                        aria-multiselectable="true"
                        aria-label={label}
                    >
                        {filteredOptions.length ? filteredOptions.map((item) => {
                            const selected = selectedIds.has(item.id);
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    role="option"
                                    aria-selected={selected}
                                    className={`requestsPage__multiOption${selected ? ' is-selected' : ''}`}
                                    onClick={() => toggleOption(item.id)}
                                >
                                    <span className="requestsPage__multiCheck" aria-hidden="true">
                                        {selected ? <CheckIcon /> : null}
                                    </span>
                                    <span>{item.name}</span>
                                </button>
                            );
                        }) : (
                            <p className="requestsPage__multiEmpty">Ничего не найдено</p>
                        )}
                    </div>
                </div>,
                rootRef.current?.closest('.requestsPage') || document.body,
            ) : null}
        </div>
    );
};

const NumberRangeField = ({
    label,
    fromKey,
    toKey,
    filters,
    errors,
    onChange,
    inputMode = 'numeric',
    suffix = '',
    placeholders = ['От', 'До'],
}) => {
    const error = errors[fromKey] || errors[toKey];
    const errorId = error ? `requests-filter-error-${toKey}` : '';
    const fields = [
        { key: fromKey, placeholder: placeholders[0] },
        { key: toKey, placeholder: placeholders[1] || 'До' },
    ];

    return (
        <div className="requestsPage__filterField">
            <span className="requestsPage__filterLabel">{label}</span>
            <div className="requestsPage__filterRange">
                {fields.map(({ key, placeholder }) => {
                    const invalid = Boolean(errors[key]);
                    const inputId = `requests-filter-${key}`;
                    return (
                        <label
                            key={key}
                            className={`requestsPage__inputWrap${suffix ? ' has-suffix' : ''}`}
                            htmlFor={inputId}
                        >
                            <span className="requestsPage__srOnly">{`${label}: ${placeholder}`}</span>
                            <input
                                id={inputId}
                                type="text"
                                className="requestsPage__filterInput"
                                value={filters[key] ?? ''}
                                onChange={(event) => onChange(key, event.target.value.replace(/\D+/g, ''))}
                                inputMode={inputMode}
                                pattern="[0-9]*"
                                placeholder={placeholder}
                                autoComplete="off"
                                aria-invalid={invalid || undefined}
                                aria-describedby={errorId || undefined}
                            />
                            {suffix ? (
                                <span className="requestsPage__inputSuffix" aria-hidden="true">{suffix}</span>
                            ) : null}
                        </label>
                    );
                })}
            </div>
            {error ? (
                <p className="requestsPage__filterError" id={errorId} role="alert">{error}</p>
            ) : null}
        </div>
    );
};

const DateRangeField = ({
    label,
    fromKey,
    toKey,
    filters,
    errors,
    onChange,
    disabled = false,
    hint = '',
    initialDate,
}) => {
    const error = errors[fromKey] || errors[toKey];
    const errorId = error ? `requests-filter-error-${toKey}` : '';
    const fields = [
        { key: fromKey, placeholder: 'С даты' },
        { key: toKey, placeholder: 'По дату' },
    ];

    return (
        <div className={`requestsPage__filterField${disabled ? ' is-disabled' : ''}`}>
            <span className="requestsPage__filterLabel">{label}</span>
            <div className="requestsPage__filterRange">
                {fields.map(({ key, placeholder }) => (
                    <BirthDatePicker
                        key={key}
                        id={`requests-filter-${key}`}
                        value={filters[key] || ''}
                        onChange={(nextValue) => onChange(key, nextValue)}
                        placeholder={placeholder}
                        ariaLabel={`${label}: ${placeholder.toLowerCase()}`}
                        minDate={FILTER_MIN_DATE}
                        maxDate={FILTER_MAX_DATE}
                        minYear={FILTER_MIN_YEAR}
                        maxYear={FILTER_MAX_YEAR}
                        initialDate={initialDate}
                        disabled={disabled}
                        invalid={Boolean(errors[key])}
                        describedBy={errorId}
                    />
                ))}
            </div>
            {error ? (
                <p className="requestsPage__filterError" id={errorId} role="alert">{error}</p>
            ) : null}
            {disabled && hint ? <p className="requestsPage__filterHint">{hint}</p> : null}
        </div>
    );
};

const RequestFilterPanel = ({
    anchorRef,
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
    const [position, setPosition] = useState(null);
    const panelRef = useRef(null);
    const panelTitleId = useId();
    const today = useMemo(() => localDateString(), []);
    const errors = useMemo(() => validateRequestFilters(draft), [draft]);
    const hasErrors = Object.keys(errors).length > 0;
    const publishDateDisabled = status === 'DRAFT';

    useEffect(() => {
        setDraft(cloneFilterValues(filters));
    }, [filters]);

    useLayoutEffect(() => {
        const updatePosition = () => {
            const anchor = anchorRef?.current;
            if (!anchor) return;
            const rect = anchor.getBoundingClientRect();
            const margin = 16;
            const viewportWidth = window.innerWidth;
            const viewportHeight = window.innerHeight;
            const header = document.querySelector('.studentCreatorHeader');
            const topBoundary = Math.max(margin, (header?.getBoundingClientRect().bottom || 0) + 12);
            const width = Math.min(760, Math.max(320, viewportWidth - margin * 2));
            const left = Math.max(margin, Math.min(rect.right - width, viewportWidth - width - margin));
            const availableHeight = Math.max(180, viewportHeight - topBoundary - margin);
            const preferredHeight = Math.min(620, availableHeight);
            const belowTop = rect.bottom + 8;
            const spaceBelow = viewportHeight - belowTop - margin;
            const top = spaceBelow < Math.min(420, preferredHeight)
                ? Math.max(topBoundary, viewportHeight - preferredHeight - margin)
                : Math.max(topBoundary, belowTop);
            const maxHeight = Math.max(180, Math.min(preferredHeight, viewportHeight - top - margin));
            setPosition({ left, top, width, maxHeight });
        };
        updatePosition();
        window.addEventListener('resize', updatePosition);
        return () => window.removeEventListener('resize', updatePosition);
    }, [anchorRef]);

    // Пока открыта панель, фон не прокручивается: иначе popover и меню «уезжают».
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
            const list = Array.isArray(current[key]) ? current[key] : [];
            const exists = list.some((item) => String(item) === String(value));
            return {
                ...current,
                [key]: exists
                    ? list.filter((item) => String(item) !== String(value))
                    : [...list, value],
            };
        });
    };

    const panelStyle = position ? {
        '--panel-left': `${position.left}px`,
        '--panel-top': `${position.top}px`,
        '--panel-width': `${position.width}px`,
        '--panel-max-height': `${position.maxHeight}px`,
    } : undefined;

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
                style={panelStyle}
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
                    <MultiSelect
                        id="requests-filter-city"
                        label="Город"
                        placeholder="Любой город"
                        searchPlaceholder="Поиск города"
                        options={cities}
                        value={draft.cityIds}
                        onChange={(next) => setField('cityIds', next)}
                    />
                    <MultiSelect
                        id="requests-filter-speciality"
                        label="Специальность"
                        placeholder="Любая специальность"
                        searchPlaceholder="Поиск специальности"
                        options={specialities}
                        value={draft.specialityIds}
                        onChange={(next) => setField('specialityIds', next)}
                    />
                    <MultiSelect
                        id="requests-filter-company"
                        label="Компания"
                        placeholder="Любая компания"
                        searchPlaceholder="Поиск компании"
                        options={companies}
                        value={draft.companyIds}
                        onChange={(next) => setField('companyIds', next)}
                    />

                    <div className="requestsPage__filterField">
                        <span className="requestsPage__filterLabel">Формат работы</span>
                        <div
                            className="requestsPage__formatChips"
                            role="group"
                            aria-label="Формат работы"
                        >
                            {WORK_FORMAT_OPTIONS.map((item) => {
                                const selected = (draft.workFormats || [])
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
                    </div>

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

                    <NumberRangeField
                        label="Количество откликов"
                        fromKey="responsesCountFrom"
                        toKey="responsesCountTo"
                        filters={draft}
                        errors={errors}
                        onChange={setField}
                        inputMode="numeric"
                    />

                    <NumberRangeField
                        label="Зарплата"
                        fromKey="salaryFrom"
                        toKey="salaryTo"
                        filters={draft}
                        errors={errors}
                        onChange={setField}
                        inputMode="numeric"
                        suffix="₽"
                    />

                    <NumberRangeField
                        label="Количество мест"
                        fromKey="studentsNeededFrom"
                        toKey="studentsNeededTo"
                        filters={draft}
                        errors={errors}
                        onChange={setField}
                        inputMode="numeric"
                        placeholders={['От 1', 'До']}
                    />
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
