import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    formatResponseDate,
    responseDateValue,
    responseStatusMeta,
    studentInitials,
    studentName,
} from '../../../entities/recruitment-request/index.js';
import { useStudentPhotoUrl } from '../../../entities/student/index.js';
import AvatarImage from '../../../shared/ui/AvatarImage/AvatarImage.jsx';
import { ArrowIcon, CheckIcon, CrossIcon, MessageIcon } from './requestDetailIcons.jsx';

const newResponsesText = (count) => (count === 1 ? '+1 новый' : `+${count} новых`);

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

const ResponseCard = ({ response }) => {
    const name = studentName(response);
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
                <span className="studentSlide__name">{name}</span>
                <span className="studentSlide__speciality">
                    {response?.speciality || response?.specialityName || 'Специальность не указана'}
                </span>
            </div>
        </>
    );

    if (profilePath) {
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
    const [slideDirection, setSlideDirection] = useState(null);
    const [viewedIds, setViewedIds] = useState(readViewedResponses);
    const count = responses.length;

    useEffect(() => {
        setIndex((current) => (count === 0 ? 0 : Math.min(current, count - 1)));
    }, [count]);

    const safeIndex = count > 0 ? Math.min(index, count - 1) : 0;
    const active = count > 0 ? responses[safeIndex] : null;
    const activeKey = responseKey(active);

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

    const pendingCount = responses.filter((response) => (
        String(response?.status || '').toUpperCase() === 'PENDING'
        && !viewedIds.has(responseKey(response))
    )).length;

    let badge = null;
    if (responsesLoaded && pendingCount > 0) {
        badge = { text: newResponsesText(pendingCount), muted: false };
    } else if (responsesLoaded && count > 0) {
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
                        onClick={() => {
                            setSlideDirection('prev');
                            setIndex(Math.max(0, safeIndex - 1));
                        }}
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
                            <p>Откликов нет</p>
                        </div>
                    ) : active ? (
                        <>
                            <div className={`studentsPanel__deck${count > 1 ? ' studentsPanel__deck--stacked' : ''}`}>
                                {count > 1 ? <span className="studentsPanel__deckBack" aria-hidden="true" /> : null}
                                <div
                                    key={safeIndex}
                                    className={`studentsPanel__deckCard${slideDirection ? ` studentsPanel__deckCard--${slideDirection}` : ''}`}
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
                        onClick={() => {
                            setSlideDirection('next');
                            setIndex(Math.min(count - 1, safeIndex + 1));
                        }}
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

export const StudentOwnPanel = ({
    cardReady,
    responsesLoaded,
    cardId,
    ownResponse,
    open,
    onRetry,
}) => {
    const status = ownResponse ? responseStatusMeta(ownResponse.status || 'PENDING') : null;
    const dateValue = ownResponse ? responseDateValue(ownResponse) : null;
    const dateText = ownResponse ? formatResponseDate(dateValue) : null;

    return (
        <aside className="studentsPanel studentsPanel--student" aria-label="Мой отклик">
            <span className="studentsPanel__badge">Мой отклик</span>

            <div className="studentsPanel__stage studentsPanel__stage--own">
                {!cardReady ? (
                    <div className="studentsPanel__placeholder" role="status">
                        <p>Загрузка отклика…</p>
                    </div>
                ) : !responsesLoaded ? (
                    <div className="studentsPanel__placeholder" role="alert">
                        <p>Не удалось проверить, отправлен ли отклик. Повторите загрузку.</p>
                        <button type="button" className="studentsPanel__retry" onClick={onRetry}>
                            Повторить
                        </button>
                    </div>
                ) : !cardId ? (
                    <div className="studentsPanel__placeholder">
                        <p>Не удалось определить карточку студента. Обновите страницу.</p>
                    </div>
                ) : ownResponse ? (
                    <article className="studentResponseCard studentResponseCard--own">
                        <span className={`studentResponseCard__status studentResponseCard__status--${status?.tone || 'pending'}`}>
                            {status?.label || 'Не указано'}
                        </span>
                        {dateText ? (
                            <time className="studentResponseCard__date" dateTime={dateValue ? String(dateValue) : undefined}>
                                {dateText}
                            </time>
                        ) : null}
                        <p className="studentResponseCard__ownText">
                            Работодатель увидит ваш отклик и сможет принять решение.
                        </p>
                    </article>
                ) : (
                    <div className="studentsPanel__placeholder">
                        <p>{open ? 'Откликнитесь, если заявка вам подходит.' : 'Заявка недоступна для отклика.'}</p>
                    </div>
                )}
            </div>

            <MessagesLink />
        </aside>
    );
};
