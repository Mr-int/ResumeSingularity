import { useEffect, useId, useRef, useState } from 'react';

const CheckIcon = () => (
    <svg
        className="requestForm__selectOptionCheck"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <path d="m3 8 3.5 3.5L13 4.5" />
    </svg>
);

const RequestFormSelect = ({
    id,
    value = '',
    options = [],
    onChange,
    placeholder = 'Не указано',
    disabled = false,
    invalid = false,
    describedBy,
}) => {
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const rootRef = useRef(null);
    const triggerRef = useRef(null);
    const optionRefs = useRef([]);
    const menuId = useId();

    const normalizedValue = String(value ?? '');
    const allOptions = [{ value: '', label: placeholder, placeholder: true }, ...options];
    const selectedIndex = allOptions.findIndex((option) => option.value === normalizedValue);
    const selectedOption = selectedIndex >= 0 ? allOptions[selectedIndex] : allOptions[0];
    const hasValue = Boolean(normalizedValue);

    const close = (restoreFocus = false) => {
        setOpen(false);
        setActiveIndex(-1);
        if (restoreFocus) {
            triggerRef.current?.focus({ preventScroll: true });
        }
    };

    useEffect(() => {
        if (!open) return undefined;

        const onPointerDown = (event) => {
            if (!rootRef.current?.contains(event.target)) {
                close();
            }
        };
        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                close(true);
            }
        };

        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    useEffect(() => {
        if (disabled && open) close();
    }, [disabled, open]);

    useEffect(() => {
        if (!open) return;
        const index = selectedIndex >= 0 ? selectedIndex : 0;
        setActiveIndex(index);
        const node = optionRefs.current[index];
        if (node) {
            node.focus({ preventScroll: true });
            node.scrollIntoView({ block: 'nearest' });
        }
    }, [open, selectedIndex]);

    const selectOption = (option) => {
        onChange?.(option.value);
        close(true);
    };

    const moveFocus = (nextIndex) => {
        const count = allOptions.length;
        const index = ((nextIndex % count) + count) % count;
        setActiveIndex(index);
        const node = optionRefs.current[index];
        if (node) {
            node.focus({ preventScroll: true });
            node.scrollIntoView({ block: 'nearest' });
        }
    };

    const handleOptionKeyDown = (event, index) => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            moveFocus(index + 1);
            return;
        }
        if (event.key === 'ArrowUp') {
            event.preventDefault();
            moveFocus(index - 1);
            return;
        }
        if (event.key === 'Home') {
            event.preventDefault();
            moveFocus(0);
            return;
        }
        if (event.key === 'End') {
            event.preventDefault();
            moveFocus(allOptions.length - 1);
            return;
        }
        if (event.key === 'Tab') {
            close();
        }
    };

    return (
        <div
            className={
                'requestForm__select'
                + (open ? ' is-open' : '')
                + (hasValue ? ' has-value' : '')
                + (invalid ? ' is-invalid' : '')
            }
            ref={rootRef}
        >
            <button
                ref={triggerRef}
                id={id}
                type="button"
                className="requestForm__selectTrigger"
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                aria-invalid={invalid ? 'true' : undefined}
                aria-describedby={describedBy || undefined}
                onClick={() => {
                    if (disabled) return;
                    if (open) close();
                    else setOpen(true);
                }}
                onKeyDown={(event) => {
                    if (disabled) return;
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                        event.preventDefault();
                        setOpen(true);
                    }
                }}
            >
                <span
                    className={
                        'requestForm__selectValue'
                        + (hasValue ? '' : ' requestForm__selectValue--placeholder')
                    }
                >
                    {selectedOption?.label || placeholder}
                </span>
                <span className="requestForm__selectChevron" aria-hidden="true" />
            </button>

            {open ? (
                <div
                    id={menuId}
                    className="requestForm__selectMenu"
                    role="listbox"
                    aria-label={placeholder}
                >
                    {allOptions.map((option, index) => {
                        const selected = option.value === selectedOption?.value;
                        return (
                            <button
                                key={option.value || '__placeholder'}
                                ref={(node) => {
                                    optionRefs.current[index] = node;
                                }}
                                type="button"
                                role="option"
                                aria-selected={selected}
                                className={
                                    'requestForm__selectOption'
                                    + (selected ? ' is-selected' : '')
                                    + (option.placeholder ? ' requestForm__selectOption--placeholder' : '')
                                    + (index === activeIndex ? ' is-active' : '')
                                }
                                onClick={() => selectOption(option)}
                                onKeyDown={(event) => handleOptionKeyDown(event, index)}
                            >
                                <span>{option.label}</span>
                                {selected ? <CheckIcon /> : null}
                            </button>
                        );
                    })}
                </div>
            ) : null}
        </div>
    );
};

export default RequestFormSelect;
