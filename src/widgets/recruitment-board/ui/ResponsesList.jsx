import { Link } from 'react-router-dom';
import { formatResponseDate, requestStatusMeta, responseDateValue, responseStatusMeta, studentInitials, studentName } from '../../../entities/recruitment-request/index.js';
import { getStudentPhotoUrl } from '../../../entities/student/index.js';
import AvatarImage from '../../../shared/ui/AvatarImage/AvatarImage.jsx';

const RESPONSE_STATUS_TONE = {
    ACCEPTED: 'success',
    REJECTED: 'error',
    PENDING: 'warning',
};

const CheckIcon = ({ size = 16 }) => (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m4 10 4 4 8-8" />
    </svg>
);

const CrossIcon = ({ size = 16 }) => (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m5 5 10 10M15 5 5 15" />
    </svg>
);

const ErrorIcon = ({ size = 16 }) => (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8.7 4.1a1.5 1.5 0 0 1 2.6 0l6 10.4a1.5 1.5 0 0 1-1.3 2.3H4a1.5 1.5 0 0 1-1.3-2.3Z M10 8v3 M10 14h.01" />
    </svg>
);

const PendingIcon = ({ size = 16 }) => (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z M10 6v4l2.5 1.5" />
    </svg>
);

const statusIcon = (status) => {
    if (status === 'ACCEPTED') return <CheckIcon />;
    if (status === 'REJECTED') return <ErrorIcon />;
    return <PendingIcon />;
};

const ResponsesList = ({
    responses,
    requestStats = {},
    busyId = null,
    onDecision,
}) => (
    <div
        className="requestsPage__responseTable ds requestsList__panel"
        data-role="employer"
        data-ds-theme="true"
    >
        <table className="requestsList__responseTable" role="table" aria-label="Отклики">
            <thead className="requestsList__responseHead" role="rowgroup">
                <tr role="row">
                    <th scope="col" role="columnheader">Студент</th>
                    <th scope="col" role="columnheader">Заявка</th>
                    <th scope="col" role="columnheader">Статус</th>
                    <th scope="col" role="columnheader">Дата отклика</th>
                    <th scope="col" role="columnheader">Действия</th>
                </tr>
            </thead>
            <tbody role="rowgroup">
                {responses.map((response) => {
                    const name = studentName(response);
                    const photoSrc = getStudentPhotoUrl(response);
                    const normalizedStatus = String(response?.status || '').toUpperCase();
                    const status = responseStatusMeta(response?.status);
                    const statusTone = RESPONSE_STATUS_TONE[normalizedStatus] || 'warning';
                    const request = response?.request;
                    const requestStatus = requestStatusMeta(request?.status);
                    const requestTitle = response?.requestTitle || 'Заявка';
                    const stats = requestStats[String(response?.requestId)] || {};
                    const needed = Number(stats.needed) || 0;
                    const accepted = Number(stats.accepted) || 0;
                    const hasPlaces = needed <= 0 || accepted < needed;
                    const canDecide = response?.status === 'PENDING' && request?.status === 'OPEN';
                    const dateValue = responseDateValue(response);
                    const dateText = formatResponseDate(dateValue);
                    const studentId = response?.studentId;
                    const studentIdText = studentId == null ? '' : encodeURIComponent(String(studentId));
                    const busy = busyId === response?.id;
                    const acceptDisabled = busy || !canDecide || !hasPlaces;
                    const rejectDisabled = busy || !canDecide;

                    return (
                        <tr
                            key={response?.id || `${response?.requestId}-${name}`}
                            className="requestsList__responseRow"
                            role="row"
                            data-status={response?.status || ''}
                        >
                            <td role="cell" className="requestsList__studentCell">
                                <div className="requestsList__student">
                                    <AvatarImage
                                        className="requestsList__avatar"
                                        src={photoSrc}
                                        alt=""
                                        fallback={(
                                            <span className="requestsList__avatar" aria-hidden="true">
                                                {studentInitials(response)}
                                            </span>
                                        )}
                                    />
                                    <div>
                                        {studentIdText ? (
                                            <Link className="requestsList__titleLink" to={`/profile/${studentIdText}`}>
                                                {name}
                                            </Link>
                                        ) : (
                                            <span className="requestsList__titleLink">{name}</span>
                                        )}
                                        <p className="requestsList__muted">{response?.speciality || 'Специальность не указана'}</p>
                                    </div>
                                </div>
                            </td>

                            <td role="cell" className="requestsList__responseRequest">
                                {request?.id != null ? (
                                    <Link
                                        className="requestsList__requestLink"
                                        to={`/recruitment-requests/${encodeURIComponent(String(request.id))}`}
                                    >
                                        {requestTitle}
                                    </Link>
                                ) : (
                                    <span className="requestsList__requestLink">{requestTitle}</span>
                                )}
                                <p className="requestsList__muted">{requestStatus.label}</p>
                            </td>

                            <td role="cell" className="requestsList__responseStatus">
                                <span className={`ds-status ds-status--${statusTone}`}>
                                    {statusIcon(normalizedStatus)}
                                    {status.label}
                                </span>
                            </td>

                            <td role="cell" className="requestsList__responseDate">
                                <time dateTime={dateValue ? String(dateValue) : undefined}>
                                    {dateText || '—'}
                                </time>
                            </td>

                            <td role="cell" className="requestsList__actionsCell">
                                <div className="requestsList__rowActions">
                                    {studentIdText ? (
                                        <Link className="ds-button ds-button--ghost" to={`/profile/${studentIdText}`}>
                                            Открыть резюме
                                        </Link>
                                    ) : (
                                        <span className="ds-button ds-button--ghost is-disabled" aria-disabled="true">
                                            Резюме недоступно
                                        </span>
                                    )}

                                    {canDecide ? (
                                        <div className="requestsList__decision" aria-busy={busy || undefined}>
                                            <button
                                                type="button"
                                                className="ds-button ds-button--secondary requestsList__decisionButton"
                                                disabled={acceptDisabled}
                                                title={!hasPlaces ? 'Все места заняты' : 'Принять'}
                                                aria-label="Принять"
                                                onClick={() => onDecision?.(response, true)}
                                            >
                                                {busy ? <span aria-hidden="true">…</span> : <CheckIcon size={20} />}
                                            </button>
                                            <button
                                                type="button"
                                                className="ds-button ds-button--ghost requestsList__decisionButton"
                                                disabled={rejectDisabled}
                                                title="Отклонить"
                                                aria-label="Отклонить"
                                                onClick={() => onDecision?.(response, false)}
                                            >
                                                <CrossIcon size={20} />
                                            </button>
                                        </div>
                                    ) : null}
                                </div>
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    </div>
);

export default ResponsesList;
