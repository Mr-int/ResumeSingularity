import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    responseDateValue,
    studentInitials,
    studentName,
} from '../../../entities/recruitment-request/index.js';
import { useStudentPhotoUrl } from '../../../entities/student/index.js';
import AvatarImage from '../../../shared/ui/AvatarImage/AvatarImage.jsx';
import { ArrowIcon, CheckIcon, CrossIcon, MessageIcon } from './requestDetailIcons.jsx';

const newResponsesText = (count) => (count === 1 ? '+1 новый' : `+${count} новых`);

const EmptyResponsesIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z" />
        <path d="M4 13.5h4l1.5 2h5l1.5-2h4" />
    </svg>
);

const VIEWED_RESPONSES_STORAGE_KEY = 'recruitmentViewedResponses';

const responseKey = (response) => {
    if (!response) return null;
    if (response.id != null && String(response.id).trim() !== '') {
        return `id:${String(response.id).trim()}`;
    }
    const studentId = response.studentId != null ? String(response.studentId).trim() : '';
    if (studentId) {
        return `student:${studentId}:${responseDateValue(response) || ''}`;
    }
    return null;
};

const readViewedResponses = () => {
    try {
        if (typeof window === 'undefined') return new Set();
        const raw = window.localStorage.getItem(VIEWED_RESPONSES_STORAGE_KEY);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw);
        return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
    } catch {
        return new Set();
    }
};

const writeViewedResponses = (ids) => {
    try {
        if (typeof window === 'undefined') return;
        window.localStorage.setItem(
            VIEWED_RESPONSES_STORAGE_KEY,
            JSON.stringify(Array.from(ids).slice(-500)),
        );
    } catch {
        // localStorage может быть недоступен — тогда просмотр живёт до перезагрузки.
    }
};

export const RequestActionsMenu = ({ draft, deleting, disabled = false, onDelete }) => {
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const handlePointerDown = (event) => {
            if (!rootRef.current?.contains(event.target)) setOpen(false);
        };
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [open]);

    return (
        <div className="requestDetail__menu" ref={rootRef}>
            <button
                type="button"
                className="requestDetail__menuTrigger"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label="Открыть меню заявки"
                disabled={disabled}
                onClick={() => setOpen((current) => !current)}
            >
                <span className="requestDetail__dots" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                </span>
            </button>
            {open ? (
                <div className="requestDetail__menuList" role="menu">
                    <button
                        type="button"
                        role="menuitem"
                        className="requestDetail__menuItem requestDetail__menuItem--danger"
                        disabled={deleting}
                        onClick={() => {
                            setOpen(false);
                            onDelete?.();
                        }}
                    >
                        {deleting ? 'Удаление…' : draft ? 'Удалить черновик' : 'Удалить заявку'}
                    </button>
                </div>
            ) : null}
        </div>
    );
};

const MessagesLink = ({ pendingCount = 0 }) => (
    <Link className="studentsPanel__messages" to="/chats">
        Открыть сообщения
        <span className="studentsPanel__messagesIcon" aria-hidden="true">
            <MessageIcon />
            {pendingCount > 0 ? (
                <span className="studentsPanel__messagesBadge">+{pendingCount}</span>
            ) : null}
        </span>
    </Link>
);

const ResponseCard = ({ response, interactive = true }) => {
    const name = studentName(response);
    const firstName = String(response?.firstName || '').trim();
    const lastName = String(response?.lastName || '').trim();
    const studentId = response?.studentId;
    const hasStudentId = studentId != null && String(studentId).trim() !== '';
    const profilePath = hasStudentId ? `/profile/${encodeURIComponent(String(studentId))}` : null;
    const photoSrc = useStudentPhotoUrl(response);
    const content = (
        <>
            <div className="studentSlide__media">
                <AvatarImage
                    className="studentSlide__photo"
                    src={photoSrc}
                    alt=""
                    fallback={(
                        <span className="studentSlide__initials" aria-hidden="true">
                            {studentInitials(response)}
                        </span>
                    )}
                />
            </div>
            <div className="studentSlide__info">
                <span className="studentSlide__name">
                    {firstName || (lastName ? '' : name)}
                    {firstName && lastName ? <br /> : null}
                    {lastName}
                </span>
                <span className="studentSlide__speciality">
                    {response?.speciality || response?.specialityName || 'Специальность не указана'}
                </span>
            </div>
        </>
    );

    if (profilePath && interactive) {
        return (
            <Link
                className="studentSlide studentSlide--link"
                to={profilePath}
                aria-label={`Открыть резюме: ${name}`}
                title="Открыть резюме"
            >
                {content}
            </Link>
        );
    }

    return <article className="studentSlide" aria-label={`Отклик: ${name}`}>{content}</article>;
};

const ResponseDecision = ({
    response,
    canReview,
    needed,
    acceptedResponses,
    busyResponseId,
    onDecision,
}) => {
    if (!response) return null;
    const responseStatus = String(response.status || '').toUpperCase();
    if (responseStatus !== 'PENDING' || !canReview) return null;

    const busy = busyResponseId === String(response.id);
    const placesFilled = needed > 0 && acceptedResponses >= needed;

    return (
        <div className="studentsPanel__decision">
            <button
                type="button"
                className="studentsPanel__decisionBtn studentsPanel__decisionBtn--accept"
                aria-label="Принять отклик"
                title={placesFilled ? 'Все места заняты' : 'Принять'}
                disabled={busyResponseId != null || placesFilled}
                onClick={() => onDecision?.(response, true)}
            >
                {busy ? '…' : (
                    <>
                        <CheckIcon />
                        <span>Принять</span>
                    </>
                )}
            </button>
            <button
                type="button"
                className="studentsPanel__decisionBtn studentsPanel__decisionBtn--reject"
                aria-label="Отклонить отклик"
                title="Отклонить"
                disabled={busyResponseId != null}
                onClick={() => onDecision?.(response, false)}
            >
                {busy ? '…' : (
                    <>
                        <CrossIcon />
                        <span>Отклонить</span>
                    </>
                )}
            </button>
        </div>
    );
};

export const RequestStudentsPanel = ({
    responses = [],
    responsesLoaded,
    loading,
    canReview,
    needed,
    acceptedResponses,
    busyResponseId,
    actionError,
    onRetry,
    onDecision,
}) => {
    const [index, setIndex] = useState(0);
    const [slide, setSlide] = useState({ outgoing: null, direction: null, id: 0 });
    const [viewedIds, setViewedIds] = useState(readViewedResponses);
    const pendingResponses = responses.filter(
        (response) => String(response?.status || '').toUpperCase() === 'PENDING',
    );
    const count = pendingResponses.length;
    const allCount = responses.length;

    useEffect(() => {
        setIndex((current) => (count === 0 ? 0 : Math.min(current, count - 1)));
    }, [count]);

    const safeIndex = count > 0 ? Math.min(index, count - 1) : 0;
    const active = count > 0 ? pendingResponses[safeIndex] : null;
    const activeKey = responseKey(active);

    useEffect(() => {
        if (!slide.outgoing) return undefined;
        const slideId = slide.id;
        const timer = window.setTimeout(() => {
            setSlide((current) => (
                current.id === slideId
                    ? { ...current, outgoing: null, direction: null }
                    : current
            ));
        }, 420);
        return () => window.clearTimeout(timer);
    }, [slide.id, slide.outgoing]);

    const startSlide = (nextIndex, direction) => {
        if (nextIndex === safeIndex || nextIndex < 0 || nextIndex >= count) return;
        setSlide((current) => ({
            outgoing: active,
            direction,
            id: current.id + 1,
        }));
        setIndex(nextIndex);
    };

    useEffect(() => {
        if (!responsesLoaded || !activeKey) return;
        setViewedIds((current) => {
            if (current.has(activeKey)) return current;
            const next = new Set(current);
            next.add(activeKey);
            writeViewedResponses(next);
            return next;
        });
    }, [activeKey, responsesLoaded]);

    const pendingCount = pendingResponses.filter(
        (response) => !viewedIds.has(responseKey(response)),
    ).length;

    let badge = null;
    if (responsesLoaded && pendingCount > 0) {
        badge = { text: newResponsesText(pendingCount), muted: false };
    } else if (responsesLoaded && allCount > 0) {
        badge = { text: 'Нет новых', muted: true };
    }

    return (
        <aside className="studentsPanel" aria-label="Отклики студентов">
            {badge ? (
                <span className={`studentsPanel__badge${badge.muted ? ' studentsPanel__badge--muted' : ''}`}>
                    {badge.text}
                </span>
            ) : null}
            {actionError ? <p className="studentsPanel__error" role="alert">{actionError}</p> : null}

            <div className="studentsPanel__slider">
                {responsesLoaded && count > 0 ? (
                    <button
                        type="button"
                        className={`studentsPanel__arrow${safeIndex <= 0 ? ' studentsPanel__arrow--inactive' : ''}`}
                        aria-label="Предыдущий студент"
                        disabled={safeIndex <= 0}
                        onClick={() => startSlide(Math.max(0, safeIndex - 1), 'prev')}
                    >
                        <ArrowIcon direction="prev" />
                    </button>
                ) : null}

                <div className="studentsPanel__stage">
                    {!responsesLoaded ? (
                        loading ? (
                            <div className="studentsPanel__placeholder" role="status">
                                <p>Загрузка откликов…</p>
                            </div>
                        ) : (
                            <div className="studentsPanel__placeholder" role="alert">
                                <p>Не удалось загрузить отклики</p>
                                <button type="button" className="studentsPanel__retry" onClick={onRetry}>
                                    Повторить
                                </button>
                            </div>
                        )
                    ) : count === 0 ? (
                        <div className="studentsPanel__placeholder studentsPanel__placeholder--empty">
                            <span className="studentsPanel__emptyIcon" aria-hidden="true">
                                <EmptyResponsesIcon />
                            </span>
                            <p className="studentsPanel__emptyTitle">
                                {allCount > 0 ? 'Новых откликов нет' : 'Откликов нет'}
                            </p>
                            <p className="studentsPanel__emptyText">
                                {allCount > 0
                                    ? 'Все отклики уже рассмотрены и остались в разделе «Отклики».'
                                    : 'Когда студенты откликнутся, их карточки появятся здесь.'}
                            </p>
                        </div>
                    ) : active ? (
                        <>
                            <div className={`studentsPanel__deck${count > 1 ? ' studentsPanel__deck--stacked' : ''}`}>
                                {count > 1 ? (
                                    <span
                                        key={`back-${slide.id}`}
                                        className={`studentsPanel__deckBack${slide.direction ? ` studentsPanel__deckBack--${slide.direction}` : ''}`}
                                        aria-hidden="true"
                                    />
                                ) : null}
                                {slide.outgoing ? (
                                    <div
                                        key={`out-${slide.id}`}
                                        className={`studentsPanel__deckCard studentsPanel__deckCard--outgoing studentsPanel__deckCard--leave-${slide.direction}`}
                                        aria-hidden="true"
                                    >
                                        <ResponseCard response={slide.outgoing} interactive={false} />
                                    </div>
                                ) : null}
                                <div
                                    key={safeIndex}
                                    className={`studentsPanel__deckCard${slide.outgoing ? ` studentsPanel__deckCard--enter-${slide.direction}` : ''}`}
                                >
                                    <ResponseCard response={active} />
                                </div>
                            </div>
                            {count > 1 ? (
                                <span className="studentsPanel__counter" aria-live="polite">
                                    {safeIndex + 1} / {count}
                                </span>
                            ) : null}
                        </>
                    ) : null}
                </div>

                {responsesLoaded && count > 0 ? (
                    <button
                        type="button"
                        className={`studentsPanel__arrow studentsPanel__arrow--next${safeIndex >= count - 1 ? ' studentsPanel__arrow--inactive' : ''}`}
                        aria-label="Следующий студент"
                        disabled={safeIndex >= count - 1}
                        onClick={() => startSlide(Math.min(count - 1, safeIndex + 1), 'next')}
                    >
                        <ArrowIcon direction="next" />
                    </button>
                ) : null}
            </div>

            <ResponseDecision
                response={active}
                canReview={canReview}
                needed={needed}
                acceptedResponses={acceptedResponses}
                busyResponseId={busyResponseId}
                onDecision={onDecision}
            />

            <MessagesLink pendingCount={responsesLoaded ? pendingCount : 0} />
        </aside>
    );
};

