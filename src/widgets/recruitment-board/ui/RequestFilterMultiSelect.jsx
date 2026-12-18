import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FilterField } from './RequestFilterFields.jsx';

const ChevronIcon = () => (
    <svg width="12" height="7" viewBox="0 0 14 8" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m1 1 6 6 6-6" />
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

const RequestFilterMultiSelect = ({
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

    const normalizedOptions = useMemo(() => options
        .filter((item) => item?.id != null)
        .map((item) => ({
            id: String(item.id),
            name: String(item.name || item.title || `ID ${item.id}`),
        })), [options]);

    const selectedIds = useMemo(() => new Set(value.map(String)), [value]);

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

    let displayValue = '';
    if (selectedNames.length) displayValue = selectedNames.join(', ');
    else if (selectedIds.size) displayValue = `Выбрано: ${selectedIds.size}`;

    const toggleOption = (optionId) => {
        const next = selectedIds.has(optionId)
            ? value.filter((item) => String(item) !== optionId)
            : [...value, optionId];
        onChange(next);
    };

    return (
        <FilterField label={label} labelId={`${id}-label`}>
            <div ref={rootRef}>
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
            </div>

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
        </FilterField>
    );
};

export default RequestFilterMultiSelect;
