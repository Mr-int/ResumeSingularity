import { Link } from 'react-router-dom';
import {
    ArchiveIcon,
    LocationIcon,
    PencilIcon,
    ResponsesIcon,
    UsersIcon,
} from './icons.jsx';
import {
    deadlineText,
    requestCity,
    requestKind,
    requestStatusMeta,
    requestTitle,
    studentsText,
} from './requestUtils.js';

const RequestCard = ({
    request,
    specialities = [],
    cities = [],
    responsesCount = 0,
    responsesState,
    onOpenResponses,
    onArchive,
    archiving = false,
}) => {
    const status = requestStatusMeta(request?.status);
    const canArchive = request?.status === 'OPEN' || request?.status === 'CLOSED';
    const title = requestTitle(request, specialities);
    const responsesKnown = responsesState === 'ok';
    const responsesFailed = responsesState === 'error';
    const responsesSkipped = responsesState === 'skipped';

    return (
        <article className="requestsPage__card" data-status={request?.status || ''}>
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
                    <Link
                        className="requestsPage__mini"
                        to={`/recruitment-requests/${encodeURIComponent(String(request?.id ?? ''))}`}
                        aria-label="Редактировать заявку"
                        title="Редактировать"
                    >
                        <PencilIcon />
                    </Link>
                    {canArchive ? (
                        <button
                            type="button"
                            className="requestsPage__mini"
                            aria-label="Отправить заявку в архив"
                            title="В архив (удаление на сервере не предусмотрено)"
                            disabled={archiving}
                            onClick={() => onArchive?.(request)}
                        >
                            <ArchiveIcon />
                        </button>
                    ) : null}
                </div>
            </div>
        </article>
    );
};

export default RequestCard;
