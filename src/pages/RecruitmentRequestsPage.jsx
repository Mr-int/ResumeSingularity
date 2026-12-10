import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/header/Header.jsx';
import RecruiterRequestsPage from '../components/recruitment/requests/RecruiterRequestsPage.jsx';
import RecruitmentRequestForm from '../components/recruitment/RecruitmentRequestForm.jsx';
import { getStoredRole } from '../services/authApi.js';
import { getAllSkills, getAllSpecialities } from '../services/studentApi.js';
import {
    createRecruitmentDraft,
    createRecruitmentRequest,
    filterRecruitmentRequests,
    listCatalogCities,
} from '../services/recruitmentApi.js';
import {
    REQUEST_STATUS,
    draftPayloadFromForm,
    emptyRequestForm,
    labelOf,
    namesById,
    payloadFromForm,
} from './catalogFormat.js';
import './catalog.css';
import { userFacingError } from '../utils/userFacingError.js';
import { isRequestExpired, isRequestNotStarted } from '../components/recruitment/requests/requestUtils.js';

const PAGE_SIZE = 20;
const FILTERS = [
    { id: '', label: 'Все' },
    { id: 'DRAFT', label: 'Черновики' },
    { id: 'OPEN', label: 'Открытые' },
    { id: 'CLOSED', label: 'Закрытые' },
    { id: 'ARCHIVED', label: 'Архив' },
];

async function loadStudentRequests() {
    const firstPage = await filterRecruitmentRequests({ status: 'OPEN', page: 0, size: 100 });
    const pages = [firstPage];
    const totalPages = Math.max(1, firstPage.totalPages || 1);

    for (let firstPageNumber = 1; firstPageNumber < totalPages; firstPageNumber += 5) {
        const pageNumbers = Array.from(
            { length: Math.min(5, totalPages - firstPageNumber) },
            (_, index) => firstPageNumber + index,
        );
        pages.push(...await Promise.all(pageNumbers.map((pageNumber) => (
            filterRecruitmentRequests({ status: 'OPEN', page: pageNumber, size: 100 })
        ))));
    }

    const rows = pages.flatMap((page) => page.data || [])
        .filter((row) => !isRequestExpired(row) && !isRequestNotStarted(row));
    return {
        data: rows,
        page: 0,
        size: PAGE_SIZE,
        totalElements: rows.length,
        totalPages: Math.ceil(rows.length / PAGE_SIZE),
    };
}

const StudentRequestsPage = () => {
    const role = getStoredRole();
    const isRecruiter = role === 'RECRUITER';
    const isStudent = role === 'STUDENT';
    const [status, setStatus] = useState('');
    const [page, setPage] = useState(0);
    const [result, setResult] = useState(null);
    const [specialities, setSpecialities] = useState([]);
    const [cities, setCities] = useState([]);
    const [skills, setSkills] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [dictionaryWarning, setDictionaryWarning] = useState('');
    const [creating, setCreating] = useState(false);
    const [form, setForm] = useState(emptyRequestForm);
    const [saving, setSaving] = useState(false);
    const generation = useRef(0);

    const load = useCallback(async () => {
        const token = generation.current + 1;
        generation.current = token;
        setLoading(true);
        setError('');

        // Справочники необязательны: их недоступность не должна ломать список.
        const [pageResult, specialityResult, cityResult, skillResult] = await Promise.allSettled([
            isRecruiter
                ? filterRecruitmentRequests({ status: status || undefined, page, size: PAGE_SIZE })
                : loadStudentRequests(),
            getAllSpecialities(),
            listCatalogCities(),
            getAllSkills(),
        ]);

        if (generation.current !== token) return;

        if (pageResult.status === 'fulfilled') {
            setResult(pageResult.value);
        } else {
            setResult(null);
            setError(userFacingError(pageResult.reason, 'Не удалось загрузить заявки'));
        }

        setSpecialities(specialityResult.status === 'fulfilled' ? specialityResult.value || [] : []);
        setCities(cityResult.status === 'fulfilled' ? cityResult.value || [] : []);
        setSkills(skillResult.status === 'fulfilled' ? skillResult.value || [] : []);
        setDictionaryWarning(
            [specialityResult, cityResult, skillResult].some((item) => item.status === 'rejected')
                ? 'Справочники специальностей, городов и навыков временно недоступны — часть полей формы может быть пустой.'
                : '',
        );
        setLoading(false);
    }, [isRecruiter, page, status]);

    useEffect(() => {
        load();
        return () => {
            generation.current += 1;
        };
    }, [load]);

    async function afterSubmit(message, targetStatus) {
        setNotice(message);
        setForm(emptyRequestForm());
        setCreating(false);
        if (page === 0 && (!isRecruiter || !status || status === targetStatus)) {
            await load();
        } else {
            setPage(0);
            setStatus(isRecruiter ? targetStatus : '');
        }
    }

    async function handleCreate(event) {
        event.preventDefault();
        setNotice('');
        setError('');
        setSaving(true);
        try {
            await createRecruitmentRequest(payloadFromForm(form));
            await afterSubmit('Заявка создана', 'OPEN');
        } catch (err) {
            setError(userFacingError(err, 'Не удалось создать заявку'));
        } finally {
            setSaving(false);
        }
    }

    async function handleDraft(event) {
        event.preventDefault();
        setNotice('');
        setError('');
        setSaving(true);
        try {
            await createRecruitmentDraft(draftPayloadFromForm(form));
            await afterSubmit('Черновик сохранён', 'DRAFT');
        } catch (err) {
            setError(userFacingError(err, 'Не удалось сохранить черновик'));
        } finally {
            setSaving(false);
        }
    }

    const rows = isRecruiter
        ? result?.data || []
        : (result?.data || []).slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

    return (
        <div className="catalog">
            <Header />
            <main className="catalog__main">
                <header className="catalog__head">
                    <div className="catalog__headText">
                        <p className="catalog__eyebrow">Набор</p>
                        <h1 className="catalog__title">{isRecruiter ? 'Мои заявки' : isStudent ? 'Предложения' : 'Заявки'}</h1>
                        <p className="catalog__lead">
                            {isRecruiter
                                ? 'Заявки вашей компании: черновики, открытые, закрытые и архив.'
                                : isStudent
                                    ? 'Открытые заявки, на которые можно откликнуться.'
                                    : 'Открытые заявки.'}
                        </p>
                    </div>
                    {isRecruiter ? (
                        <button
                            type="button"
                            className="catalog__btn catalog__btn--ghost"
                            aria-expanded={creating}
                            onClick={() => setCreating((value) => !value)}
                        >
                            {creating ? 'Скрыть форму' : 'Новая заявка'}
                        </button>
                    ) : null}
                </header>

                {notice ? <p className="catalog__ok" role="status">{notice}</p> : null}
                {error ? <p className="catalog__error" role="alert">{error}</p> : null}

                {isRecruiter && creating ? (
                    <section className="catalog__block">
                        <h2 className="catalog__blockTitle">Новая заявка или черновик</h2>
                        {dictionaryWarning ? <p className="catalog__note">{dictionaryWarning}</p> : null}
                        <form onSubmit={handleCreate}>
                            <RecruitmentRequestForm
                                form={form}
                                onChange={setForm}
                                specialities={specialities}
                                cities={cities}
                                skills={skills}
                                disabled={saving}
                            />
                            <div className="catalog__formActions">
                                <button type="submit" className="catalog__btn" disabled={saving}>
                                    {saving ? 'Создание…' : 'Создать'}
                                </button>
                                <button
                                    type="button"
                                    className="catalog__btn catalog__btn--ghost"
                                    disabled={saving}
                                    onClick={handleDraft}
                                >
                                    Сохранить черновик
                                </button>
                            </div>
                        </form>
                    </section>
                ) : null}

                {isRecruiter ? (
                    <div className="catalog__filters catalog__filtersBlock" role="group" aria-label="Фильтр по статусу">
                        {FILTERS.map((item) => (
                            <button
                                key={item.id || 'all'}
                                type="button"
                                className={`catalog__btn catalog__btn--ghost${status === item.id ? ' is-on' : ''}`}
                                aria-pressed={status === item.id}
                                onClick={() => {
                                    setStatus(item.id);
                                    setPage(0);
                                }}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                ) : null}

                {loading ? <p className="catalog__note" role="status">Загрузка заявок…</p> : null}

                {!loading && error ? (
                    <div className="catalog__empty">
                        <button type="button" className="catalog__btn catalog__btn--ghost" onClick={load}>Повторить</button>
                    </div>
                ) : null}

                {!loading && !error && rows.length === 0 ? (
                    <div className="catalog__empty">
                        <p>Заявок нет.</p>
                        <button type="button" className="catalog__btn catalog__btn--ghost" onClick={load}>Обновить</button>
                    </div>
                ) : null}

                <div className="catalog__list">
                    {rows.map((row) => (
                        <Link key={row.id} className="catalog__row" to={`/recruitment-requests/${row.id}`}>
                            <div className="catalog__rowMain">
                                <h2 className="catalog__rowTitle">{row.companyName || row.requestTitle || row.title || 'Компания не указана'}</h2>
                                <p className="catalog__meta">Нужно студентов: {row.studentCount ?? '—'}</p>
                                <p className="catalog__meta">Города: {namesById(row.cityIds, cities)}</p>
                                <p className="catalog__meta">Специальности: {namesById(row.specialityIds, specialities)}</p>
                            </div>
                            <span className={`catalog__status catalog__status--${row.status || 'PENDING'}`}>
                                {labelOf(REQUEST_STATUS, row.status)}
                            </span>
                            <span className="catalog__more">Открыть →</span>
                        </Link>
                    ))}
                </div>

                {(result?.totalPages || 0) > 1 ? (
                    <div className="catalog__pager">
                        <button
                            type="button"
                            className="catalog__btn catalog__btn--ghost"
                            disabled={page <= 0}
                            onClick={() => setPage((value) => Math.max(0, value - 1))}
                        >
                            Назад
                        </button>
                        <span>Стр. {(isRecruiter ? result?.page ?? page : page) + 1} из {result.totalPages} · {result.totalElements}</span>
                        <button
                            type="button"
                            className="catalog__btn catalog__btn--ghost"
                            disabled={page >= result.totalPages - 1}
                            onClick={() => setPage((value) => value + 1)}
                        >
                            Дальше
                        </button>
                    </div>
                ) : null}
            </main>
        </div>
    );
};

/**
 * Рекрутер видит новую страницу «Мои заявки» с карточками, фильтрами,
 * вкладкой откликов и действиями. Для студента/гостя остаётся прежний
 * каталог открытых заявок с откликом.
 */
const RecruitmentRequestsPage = () => {
    const role = getStoredRole();
    if (role === 'RECRUITER') {
        return <RecruiterRequestsPage />;
    }
    return <StudentRequestsPage />;
};

export default RecruitmentRequestsPage;
