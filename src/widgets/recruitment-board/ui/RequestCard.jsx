import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LocationIcon, ResponsesIcon, UsersIcon } from './icons.jsx';
import { deadlineText, requestCity, requestKind, requestStatusMeta, requestTitle, studentsText } from '../../../entities/recruitment-request/index.js';

const RequestCardMenu = ({ request, requestUrl, onCloseRequest, onDeleteRequest, closing = false, deleting = false }) => {
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);
    const normalizedStatus = String(request?.status || '').toUpperCase();
    const canClose = normalizedStatus === 'OPEN';
    const canEdit = normalizedStatus !== 'CLOSED';
    const deleteLabel = normalizedStatus === 'DRAFT' ? 'Удалить черновик' : 'Удалить заявку';

    useEffect(() => {
        if (!open) return undefined;

        const handleMouseDown = (event) => {
            if (!rootRef.current?.contains(event.target)) setOpen(false);
        };
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') setOpen(false);
        };

        document.addEventListener('mousedown', handleMouseDown);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleMouseDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [open]);

    const handleEdit = () => {
        setOpen(false);
        navigate(requestUrl, { state: { editRequest: true } });
    };

    const handleClose = () => {
        setOpen(false);
        onCloseRequest?.(request);
    };

    const handleDelete = () => {
        setOpen(false);
        onDeleteRequest?.(request);
    };

    return (
        <div
            className={`requestsPage__dropdown${open ? ' is-open' : ''}`}
            ref={rootRef}
        >
            <button
                type="button"
                className="requestsPage__dropdownTrigger"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label="Открыть меню заявки"
                onClick={(event) => {
                    event.stopPropagation();
                    setOpen((current) => !current);
                }}
            >
                <span className="requestsPage__dropdownDots" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                </span>
            </button>

            <ul
                className="requestsPage__dropdownMenu"
                role="menu"
                aria-hidden={!open}
            >
                {canEdit ? (
                    <li className="requestsPage__dropdownItem" role="none">
                        <button
                            type="button"
                            className="requestsPage__dropdownButton"
                            role="menuitem"
                            onClick={handleEdit}
                        >
                            Редактировать
                        </button>
                    </li>
                ) : null}
                {canClose ? (
                    <li className="requestsPage__dropdownItem" role="none">
                        <button
                            type="button"
                            className="requestsPage__dropdownButton"
                            role="menuitem"
                            disabled={closing}
                            onClick={handleClose}
                        >
                            {closing ? 'Закрытие…' : 'Закрыть заявку'}
                        </button>
                    </li>
                ) : null}
                <li className="requestsPage__dropdownItem" role="none">
                    <button
                        type="button"
                        className="requestsPage__dropdownButton requestsPage__dropdownButton--danger"
                        role="menuitem"
                        disabled={deleting}
                        onClick={handleDelete}
                    >
                        {deleting ? 'Удаление…' : deleteLabel}
                    </button>
                </li>
            </ul>
        </div>
    );
};

const RequestCard = ({
    request,
    specialities = [],
    cities = [],
    responsesCount = 0,
    responsesState,
    onOpenResponses,
    onCloseRequest,
    onDeleteRequest,
    closing = false,
    deleting = false,
    highlighted = false,
}) => {
    const navigate = useNavigate();
    const cardRef = useRef(null);
    const status = requestStatusMeta(request?.status);
    const title = requestTitle(request, specialities);
    const responsesKnown = responsesState === 'ok';
    const responsesFailed = responsesState === 'error';
    const responsesSkipped = responsesState === 'skipped';
    const requestUrl = `/recruitment-requests/${encodeURIComponent(String(request?.id ?? ''))}`;

    useEffect(() => {
        if (!highlighted) return;
        cardRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    }, [highlighted]);

    const openRequest = () => navigate(requestUrl);

    return (
        <article
            ref={cardRef}
            className={`requestsPage__card${highlighted ? ' requestsPage__card--highlight' : ''}`}
            data-status={request?.status || ''}
            role="link"
            tabIndex={0}
            aria-label={`Открыть заявку: ${title}`}
            onClick={(event) => {
                if (event.target.closest('a, button')) return;
                openRequest();
            }}
            onKeyDown={(event) => {
                if (event.target !== event.currentTarget) return;
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openRequest();
                }
            }}
        >
            <div className="requestsPage__cardTop">
                <span className="requestsPage__kind">{requestKind(request)}</span>
                <span className={`requestsPage__status requestsPage__status--${status.tone}`}>
                    {status.label}
                </span>
            </div>

            <div className="requestsPage__cardBody">
                <h2 className="requestsPage__cardTitle">{title}</h2>
                <div className="requestsPage__meta">
                    <span>
                        <LocationIcon />
                        {requestCity(request, cities)}
                    </span>
                    <span>
                        <UsersIcon />
                        {studentsText(request)}
                    </span>
                    <span>{deadlineText(request)}</span>
                </div>
            </div>

            <div className="requestsPage__cardBottom">
                {responsesSkipped ? (
                    <span className="requestsPage__responsesLink is-muted">
                        <ResponsesIcon size={18} />
                        Отклики не загружены
                    </span>
                ) : responsesFailed ? (
                    <span className="requestsPage__responsesLink is-muted" title="Не удалось загрузить отклики по заявке">
                        <ResponsesIcon size={18} />
                        Отклики недоступны
                    </span>
                ) : responsesKnown && responsesCount === 0 ? (
                    <span className="requestsPage__responsesLink is-muted">
                        <ResponsesIcon size={18} />
                        Нет откликов
                    </span>
                ) : (
                    <button
                        type="button"
                        className="requestsPage__responsesLink"
                        onClick={() => onOpenResponses?.(request)}
                    >
                        <ResponsesIcon size={18} />
                        Смотреть отклики
                        <span className="requestsPage__pillCount">{responsesCount}</span>
                    </button>
                )}

                <div className="requestsPage__cardActions">
                    <RequestCardMenu
                        request={request}
                        requestUrl={requestUrl}
                        onCloseRequest={onCloseRequest}
                        onDeleteRequest={onDeleteRequest}
                        closing={closing}
                        deleting={deleting}
                    />
                </div>
            </div>
        </article>
    );
};

export default RequestCard;
