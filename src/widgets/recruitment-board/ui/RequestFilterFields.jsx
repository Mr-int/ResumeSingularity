import BirthDatePicker from '../../../shared/ui/date-picker/BirthDatePicker.jsx';

const FILTER_MIN_YEAR = 2000;
const FILTER_MAX_YEAR = new Date().getFullYear() + 5;
const FILTER_MIN_DATE = `${FILTER_MIN_YEAR}-01-01`;
const FILTER_MAX_DATE = `${FILTER_MAX_YEAR}-12-31`;

export const FilterField = ({
    label,
    labelId,
    error = '',
    errorId = '',
    hint = '',
    disabled = false,
    children,
}) => (
    <div className={`requestsPage__filterField${disabled ? ' is-disabled' : ''}`}>
        <span className="requestsPage__filterLabel" id={labelId}>{label}</span>
        <div className="requestsPage__filterControl">
            {children}
            {error ? (
                <p className="requestsPage__filterError" id={errorId || undefined} role="alert">{error}</p>
            ) : null}
            {disabled && hint ? <p className="requestsPage__filterHint">{hint}</p> : null}
        </div>
    </div>
);

export const NumberRangeField = ({
    label,
    fromKey,
    toKey,
    filters,
    errors,
    onChange,
    suffix = '',
    fromPlaceholder = 'От',
    toPlaceholder = 'До',
}) => {
    const error = errors[fromKey] || errors[toKey];
    const errorId = error ? `requests-filter-error-${toKey}` : '';
    const fields = [
        { key: fromKey, placeholder: fromPlaceholder },
        { key: toKey, placeholder: toPlaceholder },
    ];

    return (
        <FilterField label={label} error={error} errorId={errorId}>
            <div className="requestsPage__filterRange">
                {fields.map(({ key, placeholder }) => {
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
                                inputMode="numeric"
                                pattern="[0-9]*"
                                placeholder={placeholder}
                                autoComplete="off"
                                aria-invalid={Boolean(errors[key]) || undefined}
                                aria-describedby={errorId || undefined}
                            />
                            {suffix ? (
                                <span className="requestsPage__inputSuffix" aria-hidden="true">{suffix}</span>
                            ) : null}
                        </label>
                    );
                })}
            </div>
        </FilterField>
    );
};

export const DateRangeField = ({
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
        <FilterField label={label} error={error} errorId={errorId} hint={hint} disabled={disabled}>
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
        </FilterField>
    );
};
