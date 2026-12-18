import { useEffect, useRef, useState } from 'react';
import { ChevronsIcon, SortIcon } from './icons.jsx';

const CustomSelect = ({ value, options, onChange, ariaLabel }) => {
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);
    const selected = options.find((item) => item.id === value) || options[0];

    useEffect(() => {
        const close = (event) => {
            if (!rootRef.current?.contains(event.target)) setOpen(false);
        };
        const onKeyDown = (event) => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', close);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, []);

    return (
        <div className="requestsPage__sortSelect" ref={rootRef}>
            <button
                type="button"
                className="requestsPage__sortButton"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-label={ariaLabel}
                onClick={() => setOpen((current) => !current)}
            >
                <span>{selected?.label || ''}</span>
                <span className="requestsPage__sortChevrons" aria-hidden="true"><ChevronsIcon /></span>
            </button>
            {open ? (
                <div className="requestsPage__sortMenu" role="listbox" aria-label={ariaLabel}>
                    {options.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            role="option"
                            aria-selected={item.id === value}
                            className={`requestsPage__sortOption${item.id === value ? ' is-active' : ''}`}
                            onClick={() => {
                                onChange(item.id);
                                setOpen(false);
                            }}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
            ) : null}
        </div>
    );
};

const RequestFilters = ({
    filters,
    active,
    onChange,
    ariaLabel,
    sortValue,
    sortOptions = [],
    onSortChange,
    filtersButton = null,
}) => (
    <div className="requestsPage__toolbar">
        <div className="ds-list-filters" role="group" aria-label={ariaLabel}>
            {filters.map((item) => (
                <button
                    key={item.id || 'all'}
                    type="button"
                    className="ds-button ds-button--ghost"
                    aria-pressed={active === item.id}
                    onClick={() => onChange(item.id)}
                >
                    {item.label}
                </button>
            ))}
        </div>

        <div className="requestsPage__toolbarActions">
            {filtersButton}
            {sortOptions.length ? (
                <div className="requestsPage__sort">
                    <SortIcon />
                    <CustomSelect
                        value={sortValue}
                        options={sortOptions}
                        ariaLabel="Сортировка"
                        onChange={onSortChange}
                    />
                </div>
            ) : null}
        </div>
    </div>
);

export default RequestFilters;
