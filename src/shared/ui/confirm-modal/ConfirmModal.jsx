import { useEffect, useId, useRef } from 'react';
import './confirmModal.css';

const ConfirmModal = ({
    open,
    title,
    description,
    confirmLabel = 'Удалить',
    cancelLabel = 'Отмена',
    busyLabel = 'Удаление…',
    busy = false,
    onConfirm,
    onCancel,
}) => {
    const titleId = useId();
    const descriptionId = useId();
    const dialogRef = useRef(null);
    const cancelRef = useRef(null);
    const busyRef = useRef(busy);
    const onCancelRef = useRef(onCancel);

    busyRef.current = busy;
    onCancelRef.current = onCancel;

    useEffect(() => {
        if (!open) return undefined;

        const previousActive = document.activeElement;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        cancelRef.current?.focus();

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                if (!busyRef.current) onCancelRef.current?.();
                return;
            }

            if (event.key !== 'Tab') return;

            const buttons = dialogRef.current?.querySelectorAll('button:not(:disabled)');
            if (!buttons || buttons.length === 0) return;
            const first = buttons[0];
            const last = buttons[buttons.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = previousOverflow;
            if (previousActive instanceof HTMLElement) previousActive.focus?.();
        };
    }, [open]);

    if (!open) return null;

    const handleBackdropMouseDown = (event) => {
        if (event.target !== event.currentTarget || busy) return;
        onCancel?.();
    };

    return (
        <div className="confirmModal__backdrop" onMouseDown={handleBackdropMouseDown}>
            <div
                ref={dialogRef}
                className="confirmModal"
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={description ? descriptionId : undefined}
            >
                <h2 id={titleId} className="confirmModal__title">{title}</h2>
                {description ? (
                    <p id={descriptionId} className="confirmModal__text">{description}</p>
                ) : null}
                <div className="confirmModal__actions">
                    <button
                        ref={cancelRef}
                        type="button"
                        className="confirmModal__btn confirmModal__btn--cancel"
                        disabled={busy}
                        onClick={onCancel}
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        className="confirmModal__btn confirmModal__btn--danger"
                        disabled={busy}
                        onClick={onConfirm}
                    >
                        {busy ? busyLabel : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ConfirmModal;
