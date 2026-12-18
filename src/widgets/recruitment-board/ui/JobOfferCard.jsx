import { jobPrimaryMeta, jobSecondaryMeta, requestTitle } from '../../../entities/recruitment-request/index.js';

const responseStatusMeta = (status) => {
    const normalized = String(status || '').toUpperCase();
    if (normalized === 'ACCEPTED') return { label: 'Отклик принят', tone: 'accepted' };
    if (normalized === 'REJECTED') return { label: 'Отклик отклонён', tone: 'rejected' };
    return { label: 'Отклик отправлен', tone: 'pending' };
};

const JobOfferCard = ({
    request,
    specialities = [],
    cities = [],
    mode = 'offer',
    responded = false,
    responseStatus = '',
    onView,
    onRespond,
    onCancelResponse,
    busy = false,
}) => {
    const title = requestTitle(request, specialities);
    const primaryMeta = jobPrimaryMeta(request, cities);
    const secondaryMeta = jobSecondaryMeta(request);
    const isResponseMode = mode === 'response';
    const markedAsResponded = responded && !isResponseMode;
    const statusMeta = responseStatusMeta(responseStatus);

    return (
        <article className={`job-card${markedAsResponded ? ` job-card--responded job-card--responded-${statusMeta.tone}` : ''}`}>
            <div className="job-card__head">
                <h2 className="job-card__title">{title}</h2>
                {markedAsResponded ? (
                    <span className={`job-card__status job-card__status--${statusMeta.tone}`}>
                        {statusMeta.label}
                    </span>
                ) : null}
            </div>

            <div className="job-card__info">
                <p className="job-card__meta job-card__meta--primary">{primaryMeta}</p>
                <p className="job-card__meta job-card__meta--secondary">{secondaryMeta}</p>
            </div>

            <div className="job-card__actions">
                {isResponseMode ? (
                    <button
                        type="button"
                        className="btn btn--secondary"
                        disabled={busy}
                        onClick={onCancelResponse ? () => onCancelResponse(request) : undefined}
                    >
                        Отменить отклик
                    </button>
                ) : (
                    <>
                        <button
                            type="button"
                            className="btn btn--primary"
                            onClick={onView ? () => onView(request) : undefined}
                        >
                            Посмотреть
                        </button>
                        {!markedAsResponded ? (
                            <button
                                type="button"
                                className="btn btn--secondary"
                                disabled={busy}
                                onClick={onRespond ? () => onRespond(request) : undefined}
                            >
                                Откликнуться
                            </button>
                        ) : null}
                    </>
                )}
            </div>
        </article>
    );
};

export default JobOfferCard;
