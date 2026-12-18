const XIcon = () => (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
        <path d="m4 4 8 8M12 4l-8 8" />
    </svg>
);

const ActiveFilterChips = ({ chips = [], onRemove, onReset }) => {
    if (!chips.length) return null;

    return (
        <div className="requestsPage__activeFilters" role="region" aria-label="Активные фильтры">
            <div className="requestsPage__filterChips">
                {chips.map((chip) => (
                    <span key={chip.key} className="requestsPage__filterChip">
                        <span className="requestsPage__filterChipText">{chip.text}</span>
                        <button
                            type="button"
                            className="requestsPage__filterChipRemove"
                            aria-label={`Удалить фильтр: ${chip.text}`}
                            onClick={() => onRemove?.(chip.key)}
                        >
                            <XIcon />
                        </button>
                    </span>
                ))}
            </div>
            {onReset ? (
                <button type="button" className="requestsPage__chipsReset" onClick={onReset}>
                    Сбросить все
                </button>
            ) : null}
        </div>
    );
};

export default ActiveFilterChips;
