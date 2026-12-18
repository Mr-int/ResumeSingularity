import { useEffect, useRef } from 'react';
import './toast.css';

const TOAST_DURATION_MS = 3000;

const Toast = ({ message, tone = 'success', onClose }) => {
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useEffect(() => {
        if (!message) return undefined;
        const timer = window.setTimeout(() => onCloseRef.current?.(), TOAST_DURATION_MS);
        return () => window.clearTimeout(timer);
    }, [message]);

    if (!message) return null;

    return (
        <div
            className={`toast toast--${tone}`}
            role="status"
            aria-live="polite"
        >
            {message}
        </div>
    );
};

export default Toast;
