import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header } from '../../app-header/index.js';
import EmptyState from './EmptyState.jsx';
import JobOfferCard from './JobOfferCard.jsx';
import RequestFilters from './RequestFilters.jsx';
import RequestsTabs from './RequestsTabs.jsx';
import {
    COOPERATION_FORMAT,
    RESPONSE_STATUS,
    filterRecruitmentRequests,
    isRequestExpired,
    isRequestNotStarted,
    listCatalogCities,
    listRecruitmentResponses,
    parseDate,
    sortResponseDate,
} from '../../../entities/recruitment-request/index.js';
import { getAllSpecialities, getStudentMe } from '../../../entities/student/index.js';
import { sendRecruitmentResponse } from '../../../features/recruitment-respond/index.js';
import { userFacingError } from '../../../shared/lib/userFacingError.js';
import Toast from '../../../shared/ui/toast/Toast.jsx';
import '../../../shared/styles/requestsPage.css';
import '../../../shared/styles/jobCard.css';

const PAGE_SIZE = 100;
const MAX_PAGES = 10;
const MAX_OFFERS_WITH_RESPONSES = 200;
const RESPONSE_CONCURRENCY = 6;

const OFFER_FILTERS = [
    { id: '', label: 'Все' },
    ...Object.entries(COOPERATION_FORMAT).map(([id, label]) => ({ id, label })),
];

const OFFER_SORT_OPTIONS = [
    { id: 'newest', label: 'По дате публикации' },
    { id: 'oldest', label: 'По дате публикации (старые)' },
];

const RESPONSE_FILTERS = [
    { id: '', label: 'Все' },
    ...Object.entries(RESPONSE_STATUS).map(([id, label]) => ({ id, label })),
];

const RESPONSE_SORT_OPTIONS = [
    { id: 'newest', label: 'Сначала новые' },
    { id: 'oldest', label: 'Сначала старые' },
];

async function loadOpenOffers() {
    const rows = [];
    let page = 0;
    let totalPages = 1;

    do {
        const result = await filterRecruitmentRequests({ status: 'OPEN', page, size: PAGE_SIZE });
        rows.push(...(result.data || []));
        totalPages = Math.max(1, Number(result.totalPages) || 1);
        page += 1;
    } while (page < totalPages && page < MAX_PAGES);

    const seen = new Set();
    return rows.filter((row) => {
        if (row?.id == null || row.id === '') return false;
        const key = String(row.id);
        if (seen.has(key)) return false;
        seen.add(key);
        return !isRequestExpired(row) && !isRequestNotStarted(row);
    });
}

async function mapWithConcurrency(items, limit, worker) {
    const result = new Array(items.length);
    let cursor = 0;
    const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (cursor < items.length) {
            const index = cursor;
            cursor += 1;
            result[index] = await worker(items[index], index);
        }
    });
    await Promise.all(workers);
    return result;
}

const StudentOffersPage = () => {
    const navigate = useNavigate();
    const generation = useRef(0);

    const [tab, setTab] = useState('requests');
    const [formatFilter, setFormatFilter] = useState('');
    const [offerSort, setOfferSort] = useState('newest');
    const [responseStatusFilter, setResponseStatusFilter] = useState('');
    const [responseSort, setResponseSort] = useState('newest');

    const [offers, setOffers] = useState([]);
    const [myResponses, setMyResponses] = useState([]);
    const [specialities, setSpecialities] = useState([]);
    const [cities, setCities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [notice, setNotice] = useState('');
    const [info, setInfo] = useState('');
    const [actionError, setActionError] = useState('');
    const [dictionaryWarning, setDictionaryWarning] = useState('');
    const [truncatedResponses, setTruncatedResponses] = useState(false);
    const [busyOfferId, setBusyOfferId] = useState(null);

    const load = useCallback(async ({ silent = false } = {}) => {
        const token = generation.current + 1;
        generation.current = token;
        if (!silent) setLoading(true);
        setLoadError('');

        const [offersResult, specialityResult, cityResult, meResult] = await Promise.allSettled([
            loadOpenOffers(),
            getAllSpecialities(),
            listCatalogCities(),
            getStudentMe(),
        ]);

        if (generation.current !== token) return;

        const nextSpecialities = specialityResult.status === 'fulfilled' ? specialityResult.value || [] : [];
        const nextCities = cityResult.status === 'fulfilled' ? cityResult.value || [] : [];
        setSpecialities(nextSpecialities);
        setCities(nextCities);

        const warnings = [];
        if ([specialityResult, cityResult].some((item) => item.status === 'rejected')) {
            warnings.push('Справочники специальностей и городов временно недоступны — названия в карточках могут быть неполными.');
        }

        const studentId = meResult.status === 'fulfilled' ? meResult.value?.id : null;
        const hasStudentId = studentId != null && studentId !== '';
        if (!hasStudentId) {
            warnings.push('Не удалось определить карточку студента — раздел «Мои отклики» может быть неполным.');
        }

        if (offersResult.status !== 'fulfilled') {
            setOffers([]);
            setMyResponses([]);
            setTruncatedResponses(false);
            setDictionaryWarning(warnings.join(' '));
            setLoadError(userFacingError(offersResult.reason, 'Не удалось загрузить предложения'));
            if (!silent) setLoading(false);
            return;
        }

        const rows = offersResult.value;
        setOffers(rows);

        if (!hasStudentId) {
            setMyResponses([]);
            setTruncatedResponses(false);
            setDictionaryWarning(warnings.join(' '));
            if (!silent) setLoading(false);
            return;
        }

        const withResponses = rows.slice(0, MAX_OFFERS_WITH_RESPONSES);
        const responseResults = await mapWithConcurrency(
            withResponses,
            RESPONSE_CONCURRENCY,
            async (request) => {
                try {
                    const list = await listRecruitmentResponses(request.id, {
                        skipAuthRedirect: true,
                        skipSessionClearOn403: true,
                    });
                    return { ok: true, list };
                } catch (responseError) {
                    return { ok: false, error: responseError };
                }
            },
        );

        if (generation.current !== token) return;

        const nextResponses = [];
        let failedCount = 0;
        responseResults.forEach((entry, index) => {
            const request = withResponses[index];
            if (!entry.ok) {
                failedCount += 1;
                return;
            }
            const ownResponse = (entry.list || []).find(
                (row) => row?.studentId != null && String(row.studentId) === String(studentId),
            );
            if (!ownResponse) return;
            nextResponses.push({
                ...ownResponse,
                requestId: request.id,
                request,
            });
        });

        if (failedCount > 0) {
            warnings.push(`Не удалось загрузить отклики по ${failedCount} предложениям — раздел «Мои отклики» может быть неполным.`);
        }

        setMyResponses(nextResponses);
        setTruncatedResponses(rows.length > withResponses.length);
        setDictionaryWarning(warnings.join(' '));
        if (!silent) setLoading(false);
    }, []);

    useEffect(() => {
        load();
        return () => {
            generation.current += 1;
        };
    }, [load]);

    const filteredOffers = useMemo(() => {
        const rows = formatFilter
            ? offers.filter((offer) => offer.cooperationFormat === formatFilter)
            : [...offers];

        const timeOf = (offer) => {
            const published = parseDate(offer.publishedFrom);
            if (published) return published.getTime();
            const id = Number(offer.id);
            return Number.isFinite(id) ? id : 0;
        };

        rows.sort((first, second) => (
            offerSort === 'oldest'
                ? timeOf(first) - timeOf(second)
                : timeOf(second) - timeOf(first)
        ));
        return rows;
    }, [offers, formatFilter, offerSort]);

    const responsesByRequestId = useMemo(() => {
        const map = new Map();
        myResponses.forEach((response) => {
            if (response?.requestId == null) return;
            map.set(String(response.requestId), response);
        });
        return map;
    }, [myResponses]);

    const filteredResponses = useMemo(() => {
        const rows = responseStatusFilter
            ? myResponses.filter((response) => response.status === responseStatusFilter)
            : [...myResponses];

        rows.sort((first, second) => (
            responseSort === 'oldest'
                ? sortResponseDate(first) - sortResponseDate(second)
                : sortResponseDate(second) - sortResponseDate(first)
        ));
        return rows;
    }, [myResponses, responseStatusFilter, responseSort]);

    const handleTabChange = (nextTab) => {
        setTab(nextTab);
        setNotice('');
        setInfo('');
        setActionError('');
    };

    const handleView = (request) => {
        if (request?.id == null || request.id === '') return;
        navigate(`/recruitment-requests/${encodeURIComponent(String(request.id))}`);
    };

    async function handleRespond(request) {
        if (request?.id == null || request.id === '' || busyOfferId != null) return;
        setBusyOfferId(String(request.id));
        setNotice('');
        setInfo('');
        setActionError('');
        try {
            await sendRecruitmentResponse(request.id);
            await load({ silent: true });
            setNotice('Отклик отправлен');
        } catch (respondError) {
            if (respondError?.status === 409) {
                await load({ silent: true });
                setNotice('Отклик на это предложение уже отправлен');
            } else {
                setActionError(userFacingError(respondError, 'Не удалось откликнуться'));
            }
        } finally {
            setBusyOfferId(null);
        }
    }

    function handleCancelResponse() {
        setNotice('');
        setActionError('');
        setInfo('Отмена отклика пока недоступна: сервер не поддерживает отмену отклика.');
    }

    return (
        <div className="requestsPage">
            <Header />
            <main className="requestsPage__main">
                <header className="requestsPage__head">
                    <h1 className="requestsPage__title">Предложения</h1>
                </header>

                <RequestsTabs
                    active={tab}
                    onChange={handleTabChange}
                    responsesCount={myResponses.length}
                    requestsLabel="Предложения"
                    responsesLabel="Мои отклики"
                    ariaLabel="Раздел предложений"
                />

                <Toast key={`notice:${notice}`} message={notice} onClose={() => setNotice('')} />
                <Toast
                    key={`info:${info}`}
                    message={info}
                    tone="info"
                    onClose={() => setInfo('')}
                />
                <Toast
                    key={`error:${actionError}`}
                    message={actionError}
                    tone="error"
                    onClose={() => setActionError('')}
                />
                <Toast
                    key={`warning:${dictionaryWarning}`}
                    message={dictionaryWarning}
                    tone="warning"
                    onClose={() => setDictionaryWarning('')}
                />
                {truncatedResponses ? (
                    <Toast
                        key="offer-truncated-responses"
                        message={`Отклики загружены для первых ${MAX_OFFERS_WITH_RESPONSES} предложений.`}
                        tone="info"
                    />
                ) : null}

                {loading ? <p className="requestsPage__loading" role="status">Загрузка предложений…</p> : null}

                {!loading && loadError ? (
                    <EmptyState
                        title="Не удалось загрузить предложения"
                        description={loadError}
                        action={(
                            <button type="button" className="requestsPage__emptyCreate" onClick={() => load()}>
                                Повторить
                            </button>
                        )}
                    />
                ) : null}

                {!loading && !loadError && tab === 'requests' ? (
                    <>
                        <RequestFilters
                            filters={OFFER_FILTERS}
                            active={formatFilter}
                            onChange={setFormatFilter}
                            ariaLabel="Фильтр предложений"
                            sortValue={offerSort}
                            sortOptions={OFFER_SORT_OPTIONS}
                            onSortChange={setOfferSort}
                        />

                        {filteredOffers.length > 0 ? (
                            <div className="requestsPage__offers">
                                {filteredOffers.map((offer) => {
                                    const ownResponse = responsesByRequestId.get(String(offer.id));
                                    return (
                                        <JobOfferCard
                                            key={offer.id}
                                            request={offer}
                                            specialities={specialities}
                                            cities={cities}
                                            responded={Boolean(ownResponse)}
                                            responseStatus={ownResponse?.status}
                                            onView={handleView}
                                            onRespond={handleRespond}
                                            busy={busyOfferId === String(offer.id)}
                                        />
                                    );
                                })}
                            </div>
                        ) : offers.length === 0 ? (
                            <EmptyState
                                title="Пока нет предложений"
                                description="Когда работодатели опубликуют предложения, они появятся здесь."
                            />
                        ) : (
                            <EmptyState
                                title="По выбранному фильтру предложений нет"
                                description="Измените фильтр, чтобы увидеть остальные предложения."
                                action={(
                                    <button
                                        type="button"
                                        className="requestsPage__emptyCreate"
                                        onClick={() => setFormatFilter('')}
                                    >
                                        Показать все
                                    </button>
                                )}
                            />
                        )}
                    </>
                ) : null}

                {!loading && !loadError && tab === 'responses' ? (
                    <>
                        <RequestFilters
                            filters={RESPONSE_FILTERS}
                            active={responseStatusFilter}
                            onChange={setResponseStatusFilter}
                            ariaLabel="Фильтр откликов"
                            sortValue={responseSort}
                            sortOptions={RESPONSE_SORT_OPTIONS}
                            onSortChange={setResponseSort}
                        />

                        {filteredResponses.length > 0 ? (
                            <div className="requestsPage__offers">
                                {filteredResponses.map((response) => (
                                    <JobOfferCard
                                        key={response.id ?? response.requestId}
                                        request={response.request}
                                        specialities={specialities}
                                        cities={cities}
                                        mode="response"
                                        onCancelResponse={handleCancelResponse}
                                    />
                                ))}
                            </div>
                        ) : myResponses.length === 0 ? (
                            <EmptyState
                                title="У вас пока нет откликов"
                                description="Откликнитесь на подходящее предложение, и оно появится здесь."
                            />
                        ) : (
                            <EmptyState
                                title="Откликов с таким фильтром нет"
                                description="Измените фильтр, чтобы увидеть остальные отклики."
                                action={(
                                    <button
                                        type="button"
                                        className="requestsPage__emptyCreate"
                                        onClick={() => setResponseStatusFilter('')}
                                    >
                                        Показать все
                                    </button>
                                )}
                            />
                        )}
                    </>
                ) : null}
            </main>
        </div>
    );
};

export default StudentOffersPage;
