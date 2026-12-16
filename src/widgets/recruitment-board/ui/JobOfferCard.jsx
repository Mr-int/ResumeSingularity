import { jobPrimaryMeta, jobSecondaryMeta, requestTitle } from '../../../entities/recruitment-request/index.js';

const JobOfferCard = ({
    request,
    specialities = [],
    cities = [],
    mode = 'offer',
    onView,
    onRespond,
    onCancelResponse,
    busy = false,
}) => {
    const title = requestTitle(request, specialities);
    const primaryMeta = jobPrimaryMeta(request, cities);
    const secondaryMeta = jobSecondaryMeta(request);
    const isResponseMode = mode === 'response';

    return (
        <article className="job-card">
            <h2 className="job-card__title">{title}</h2>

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
                        <button
                            type="button"
                            className="btn btn--secondary"
                            disabled={busy}
                            onClick={onRespond ? () => onRespond(request) : undefined}
                        >
                            Откликнуться
                        </button>
                    </>
                )}
            </div>
        </article>
    );
};

export default JobOfferCard;
