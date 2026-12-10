import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAllSpecialities } from '../../services/studentApi.js';
import { filterRecruitmentRequests, listCatalogCities } from '../../services/recruitmentApi.js';
import {
    deadlineText,
    requestCity,
    requestKind,
    requestStatusMeta,
    requestTitle,
    studentsText,
} from '../recruitment/requests/requestUtils.js';
import '../../pages/requestsPage.css';

const MAX_PREVIEW_REQUESTS = 4;

const RecruiterRequestsSection = ({ recruiterId }) => {
    const [requests, setRequests] = useState([]);
    const [specialities, setSpecialities] = useState([]);
    const [cities, setCities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        const [requestResult, specialityResult, cityResult] = await Promise.allSettled([
            filterRecruitmentRequests({ page: 0, size: 100 }),
            getAllSpecialities(),
            listCatalogCities(),
        ]);

        if (requestResult.status === 'rejected') {
            setRequests([]);
            setError('Не удалось загрузить заявки.');
        } else {
            const ownRequests = (requestResult.value.data || []).filter(
                (request) => String(request?.recruiterId ?? '') === String(recruiterId ?? ''),
            );
            setRequests(ownRequests.slice(0, MAX_PREVIEW_REQUESTS));
        }

        setSpecialities(specialityResult.status === 'fulfilled' ? specialityResult.value || [] : []);
        setCities(cityResult.status === 'fulfilled' ? cityResult.value || [] : []);
        setLoading(false);
    }, [recruiterId]);

    useEffect(() => {
        load();
    }, [load]);

    return (
        <section className="accountPage__card accountPage__requests">
            <header className="accountPage__requestsHeader">
                <h2 className="accountPage__cardTitle">Мои заявки</h2>
                <Link className="requestsPage__create accountPage__requestsAll" to="/recruitment-requests">
                    Все заявки
                </Link>
            </header>

            {loading ? <p className="accountPage__muted" role="status">Загрузка заявок…</p> : null}
            {error ? (
                <div className="accountPage__error" role="alert">
                    <p>{error}</p>
                    <button type="button" className="accountPage__requestsRetry" onClick={load}>Повторить</button>
                </div>
            ) : null}

            {!loading && !error && requests.length === 0 ? (
                <div className="accountPage__requestsEmpty">
                    <p className="accountPage__text">Заявок пока нет.</p>
                    <Link className="requestsPage__emptyCreate" to="/recruitment-requests/new">Создать заявку</Link>
                </div>
            ) : null}

            {!loading && !error && requests.length > 0 ? (
                <div className="accountPage__requestGrid">
                    {requests.map((request) => {
                        const status = requestStatusMeta(request.status);
                        return (
                            <Link
                                key={request.id}
                                className="requestsPage__card accountPage__requestCard"
                                to={`/recruitment-requests/${encodeURIComponent(String(request.id))}`}
                            >
                                <div className="requestsPage__cardTop">
                                    <span className="requestsPage__kind">{requestKind(request)}</span>
                                    <span className={`requestsPage__status requestsPage__status--${status.tone}`}>
                                        {status.label}
                                    </span>
                                </div>
                                <div className="requestsPage__cardBody">
                                    <h3 className="requestsPage__cardTitle">{requestTitle(request, specialities)}</h3>
                                    <div className="requestsPage__meta">
                                        <span>{requestCity(request, cities)}</span>
                                        <span>{studentsText(request)}</span>
                                        <span>{deadlineText(request)}</span>
                                    </div>
                                </div>
                                <div className="requestsPage__cardBottom">
                                    <span className="requestsPage__responsesLink">Открыть заявку →</span>
                                </div>
                            </Link>
                        );
                    })}
                </div>
            ) : null}
        </section>
    );
};

export default RecruiterRequestsSection;
