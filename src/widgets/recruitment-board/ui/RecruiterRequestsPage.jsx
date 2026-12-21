import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Header } from '../../app-header/index.js';
import ActiveFilterChips from './ActiveFilterChips.jsx';
import EmptyState from './EmptyState.jsx';
import RequestCard from './RequestCard.jsx';
import RequestFilterPanel from './RequestFilterPanel.jsx';
import RequestFilters from './RequestFilters.jsx';
import RequestListSkeleton from './RequestListSkeleton.jsx';
import RequestPagination from './RequestPagination.jsx';
import RequestsTabs from './RequestsTabs.jsx';
import ResponsesList from './ResponsesList.jsx';
import { FilterIcon, PlusIcon } from './icons.jsx';
import {
    NEW_RESPONSES_FILTERS,
    REQUEST_SORT_DEFINITIONS,
    REQUEST_STATUS_TABS,
    buildActiveRequestFilterChips,
    closeRecruitmentRequest,
    countActiveRequestFilters,
    deleteRecruitmentRequest,
    emptyRequestFilterValues,
    filterRecruitmentRequests,
    isRequestExpired,
    listCatalogCities,
    listRecruitmentResponses,
    parseRequestListState,
    removeRequestFilterChip,
    requestTitle,
    responseDateValue,
    serializeRequestListState,
    sortResponseDate,
    toRequestFilterCriteria,
} from '../../../entities/recruitment-request/index.js';
import { getAllCompanies, getAllSpecialities } from '../../../entities/student/index.js';
import { decideRecruitmentResponse } from '../../../features/recruitment-decide-response/index.js';
import { userFacingError } from '../../../shared/lib/userFacingError.js';
import ConfirmModal from '../../../shared/ui/confirm-modal/ConfirmModal.jsx';
import Toast from '../../../shared/ui/toast/Toast.jsx';
import '../../../shared/styles/requestsPage.css';

const REQUESTS_PAGE_SIZE = 20;
const ALL_REQUESTS_PAGE_SIZE = 100;
const MAX_PAGES = 10;
const MAX_REQUESTS_WITH_RESPONSES = 200;

const RESPONSE_FILTERS = [
    { id: '', label: 'Все' },
    { id: 'PENDING', label: 'Ждут решения' },
    { id: 'ACCEPTED', label: 'Приняты' },
    { id: 'REJECTED', label: 'Отклонены' },
];

async function loadRequestsByStatus(status) {
    const rows = [];
    let page = 0;
    let totalPages = 1;

    do {
        const params = { page, size: ALL_REQUESTS_PAGE_SIZE };
        if (status) params.status = status;
        const result = await filterRecruitmentRequests(params);
        rows.push(...(result.data || []));
        totalPages = Math.max(1, Number(result.totalPages) || 1);
        page += 1;
    } while (page < totalPages && page < MAX_PAGES);

    return rows;
}

async function loadAllRequests() {
    // Общий фильтр может не возвращать черновики, поэтому догружаем их отдельно.
    const [allRows, draftRows] = await Promise.all([
        loadRequestsByStatus(''),
        loadRequestsByStatus('DRAFT'),
    ]);
    const seen = new Set();
    return [...allRows, ...draftRows]
        .map((row) => ({
            ...row,
            status: String(row?.status || '').toUpperCase(),
        }))
        .filter((row) => {
            if (row?.id == null || row.id === '') return false;
            if (row.status === 'ARCHIVED' || row.status === 'DELETED') return false;
            const key = String(row.id);
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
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

const RecruiterRequestsPage = () => {
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const urlState = useMemo(() => parseRequestListState(searchParams), [searchParams]);
    const {
        tab,
        status: statusFilter,
        filters: activeFilters,
        sortValue,
        page,
    } = urlState;

    const generation = useRef(0);
    const listGeneration = useRef(0);

    const [filterPanelOpen, setFilterPanelOpen] = useState(false);
    const filterButtonRef = useRef(null);

    const [responseStatusFilter, setResponseStatusFilter] = useState('');
    const [responseSortValue, setResponseSortValue] = useState('request');
    const [responseRequestFilter, setResponseRequestFilter] = useState('');

    const [requests, setRequests] = useState([]);
    const [pageRequests, setPageRequests] = useState([]);
    const [pageInfo, setPageInfo] = useState({ page: 1, totalPages: 1, totalElements: 0 });
    const [responses, setResponses] = useState([]);
    const [responseStates, setResponseStates] = useState({});
    const [specialities, setSpecialities] = useState([]);
    const [cities, setCities] = useState([]);
    const [companies, setCompanies] = useState([]);

    const [loading, setLoading] = useState(true);
    const [workspaceError, setWorkspaceError] = useState('');
    const [listLoading, setListLoading] = useState(true);
    const [listError, setListError] = useState('');
    const [listReloadKey, setListReloadKey] = useState(0);
    const [notice, setNotice] = useState('');
    const [actionError, setActionError] = useState('');
    const [dictionaryWarning, setDictionaryWarning] = useState('');
    const [truncatedResponses, setTruncatedResponses] = useState(false);
    const [closingId, setClosingId] = useState(null);
    const [deletingId, setDeletingId] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [highlightTarget, setHighlightTarget] = useState(null);
    const highlightSearchRef = useRef(null);
    const [busyResponseId, setBusyResponseId] = useState(null);

    const commitUrlState = useCallback((patch = {}, { resetPage = false, replace = false } = {}) => {
        const next = serializeRequestListState({
            tab: patch.tab !== undefined ? patch.tab : urlState.tab,
            status: patch.status !== undefined ? patch.status : urlState.status,
            filters: patch.filters !== undefined ? patch.filters : urlState.filters,
            sortValue: patch.sortValue !== undefined ? patch.sortValue : urlState.sortValue,
            page: resetPage ? 1 : (patch.page !== undefined ? patch.page : urlState.page),
        });
        setSearchParams(next, { replace });
    }, [setSearchParams, urlState]);

    const load = useCallback(async () => {
        const token = generation.current + 1;
        generation.current = token;
        setLoading(true);
        setWorkspaceError('');

        const [specialityResult, cityResult, companyResult] = await Promise.allSettled([
            getAllSpecialities(),
            listCatalogCities(),
            getAllCompanies(),
        ]);

        if (generation.current !== token) return;

        const specialityList = specialityResult.status === 'fulfilled'
            ? specialityResult.value || []
            : [];
        const cityList = cityResult.status === 'fulfilled'
            ? cityResult.value || []
            : [];
        const companyList = companyResult.status === 'fulfilled'
            ? companyResult.value || []
            : [];

        setSpecialities(specialityList);
        setCities(cityList);
        setCompanies(companyList);
        setDictionaryWarning(
            [specialityResult, cityResult, companyResult].some((item) => item.status === 'rejected')
                ? 'Справочники специальностей, городов и компаний временно недоступны — названия в карточках и фильтрах могут быть неполными.'
                : '',
        );

        try {
            const rows = await loadAllRequests();
            if (generation.current !== token) return;

            const expiredRequests = rows.filter((request) => isRequestExpired(request));
            const closeResults = await Promise.allSettled(
                expiredRequests.map((request) => closeRecruitmentRequest(request.id)),
            );
            const closedIds = new Set();
            closeResults.forEach((result, index) => {
                const request = expiredRequests[index];
                if (result.status === 'fulfilled') {
                    closedIds.add(String(request.id));
                } else {
                    console.error('[Recruitment] expired request close failed', {
                        requestId: request.id,
                        error: result.reason,
                    });
                }
            });
            const currentRows = rows.map((request) => (
                closedIds.has(String(request.id)) ? { ...request, status: 'CLOSED' } : request
            ));

            const withResponses = currentRows.slice(0, MAX_REQUESTS_WITH_RESPONSES);
            const nextStates = {};
            currentRows.forEach((row, index) => {
                nextStates[String(row.id)] = index < withResponses.length ? 'ok' : 'skipped';
            });

            const responseResults = await mapWithConcurrency(withResponses, 6, async (request) => {
                try {
                    const list = await listRecruitmentResponses(request.id, {
                        skipAuthRedirect: true,
                        skipSessionClearOn403: true,
                    });
                    return { ok: true, list };
                } catch (requestError) {
                    return { ok: false, error: requestError };
                }
            });

            if (generation.current !== token) return;

            const nextResponses = [];
            responseResults.forEach((entry, index) => {
                const request = withResponses[index];
                const key = String(request.id);
                if (!entry.ok) {
                    nextStates[key] = 'error';
                    return;
                }
                nextStates[key] = 'ok';
                (entry.list || []).forEach((response) => {
                    nextResponses.push({
                        ...response,
                        requestId: request.id,
                        request,
                        requestTitle: requestTitle(request, specialityList),
                    });
                });
            });

            setRequests(currentRows);
            setResponses(nextResponses);
            setResponseStates(nextStates);
            setTruncatedResponses(currentRows.length > withResponses.length);
            if (closedIds.size > 0) {
                setListReloadKey((current) => current + 1);
            }
        } catch (loadError) {
            if (generation.current !== token) return;
            setRequests([]);
            setResponses([]);
            setResponseStates({});
            setTruncatedResponses(false);
            setWorkspaceError(userFacingError(loadError, 'Не удалось загрузить заявки'));
        } finally {
            if (generation.current === token) setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
        return () => {
            generation.current += 1;
        };
    }, [load]);

    useEffect(() => {
        const state = location.state;
        let highlightSource = state;
        if (!state) {
            try {
                const candidates = [
                    window.localStorage.getItem('recruitmentHighlightRequest'),
                    window.sessionStorage.getItem('recruitmentHighlightRequest'),
                ]
                    .map((raw) => {
                        try { return raw ? JSON.parse(raw) : null; } catch { return null; }
                    })
                    .filter((saved) => (
                        saved && Date.now() - Number(saved.savedAt || 0) < 5 * 60 * 1000
                    ))
                    .sort((a, b) => Number(b.savedAt || 0) - Number(a.savedAt || 0));
                highlightSource = candidates[0] || null;
            } catch {
                highlightSource = null;
            }
        }
        if (!highlightSource) return;
        if (highlightSource.notice) setNotice(highlightSource.notice);
        if (
            (highlightSource.highlightRequestId != null && String(highlightSource.highlightRequestId).trim() !== '')
            || (highlightSource.highlightTitle && String(highlightSource.highlightTitle).trim() !== '')
        ) {
            highlightSearchRef.current = null;
            setHighlightTarget({
                id: highlightSource.highlightRequestId != null && String(highlightSource.highlightRequestId).trim() !== ''
                    ? String(highlightSource.highlightRequestId)
                    : null,
                title: highlightSource.highlightTitle ? String(highlightSource.highlightTitle) : '',
            });
        }
        try {
            window.localStorage.removeItem('recruitmentHighlightRequest');
            window.sessionStorage.removeItem('recruitmentHighlightRequest');
        } catch {
            // ignore
        }
        if (state) {
            try {
                // Убираем state из history без повторной навигации React Router:
                // navigate(replace) на только что смонтированной странице сбрасывал
                // выставленные notice/highlightTarget в production-сборке.
                window.history.replaceState(
                    { ...(window.history.state || {}), usr: null },
                    document.title,
                );
            } catch {
                // ignore
            }
        }
    }, [location.pathname, location.search, location.state]);

    useEffect(() => {
        if (!highlightTarget || listLoading || listError || tab !== 'requests') return undefined;
        const hasTarget = pageRequests.some((request) => (
            highlightTarget.id
                ? String(request.id) === highlightTarget.id
                : requestTitle(request, specialities) === highlightTarget.title
        ));
        if (hasTarget) {
            const timer = window.setTimeout(() => setHighlightTarget(null), 3800);
            return () => window.clearTimeout(timer);
        }

        const targetKey = highlightTarget.id || highlightTarget.title;
        if (!targetKey || highlightSearchRef.current === targetKey) return undefined;
        highlightSearchRef.current = targetKey;

        let cancelled = false;
        const criteria = toRequestFilterCriteria({
            status: statusFilter,
            filters: activeFilters,
            sortValue,
        });

        (async () => {
            try {
                let current = 0;
                let totalPages = 1;
                let foundPage = null;
                while (current < totalPages && current < 10 && !cancelled) {
                    const result = await filterRecruitmentRequests({
                        ...criteria,
                        page: current,
                        size: REQUESTS_PAGE_SIZE,
                    });
                    const rows = result.data || [];
                    const found = rows.some((request) => (
                        highlightTarget.id
                            ? String(request.id) === highlightTarget.id
                            : requestTitle(request, specialities) === highlightTarget.title
                    ));
                    if (found) {
                        foundPage = current + 1;
                        break;
                    }
                    totalPages = Math.max(1, Number(result.totalPages) || 1);
                    current += 1;
                }
                if (!cancelled && foundPage && foundPage !== page) {
                    commitUrlState({ page: foundPage });
                }
            } catch {
                // Если поиск страницы не удался, просто остаёмся на текущей.
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [
        highlightTarget,
        listLoading,
        listError,
        tab,
        pageRequests,
        specialities,
        statusFilter,
        activeFilters,
        sortValue,
        page,
        commitUrlState,
    ]);

    useEffect(() => {
        setFilterPanelOpen(false);
    }, [statusFilter, tab]);

    useEffect(() => {
        if (tab !== 'requests') return undefined;

        const token = listGeneration.current + 1;
        listGeneration.current = token;
        const controller = new AbortController();
        let cancelled = false;
        setListLoading(true);
        setListError('');

        const criteria = toRequestFilterCriteria({
            status: statusFilter,
            filters: activeFilters,
            sortValue,
        });

        filterRecruitmentRequests({
            ...criteria,
            page: Math.max(0, page - 1),
            size: REQUESTS_PAGE_SIZE,
            signal: controller.signal,
        })
            .then((result) => {
                if (cancelled || listGeneration.current !== token) return;
                const rows = (result.data || [])
                    .map((row) => ({
                        ...row,
                        status: String(row?.status || '').toUpperCase(),
                    }))
                    .filter((row) => (
                        row?.id != null
                        && row.id !== ''
                        && row.status !== 'ARCHIVED'
                        && row.status !== 'DELETED'
                    ));
                const totalElements = Number.isFinite(result.totalElements)
                    ? result.totalElements
                    : rows.length;
                const totalPages = Math.max(
                    1,
                    Number(result.totalPages) || Math.ceil(totalElements / REQUESTS_PAGE_SIZE) || 1,
                );
                setPageRequests(rows);
                setPageInfo({ page, totalPages, totalElements });
                if (page > totalPages) {
                    const nextParams = serializeRequestListState({
                        tab,
                        status: statusFilter,
                        filters: activeFilters,
                        sortValue,
                        page: totalPages,
                    });
                    setSearchParams(nextParams, { replace: true });
                }
            })
            .catch((requestError) => {
                if (cancelled || listGeneration.current !== token) return;
                if (requestError?.name === 'AbortError') return;
                setPageRequests([]);
                setPageInfo({ page, totalPages: 1, totalElements: 0 });
                setListError(userFacingError(requestError, 'Не удалось загрузить заявки'));
            })
            .finally(() => {
                if (!cancelled && listGeneration.current === token) setListLoading(false);
            });

        return () => {
            cancelled = true;
            controller.abort();
            if (listGeneration.current === token) listGeneration.current += 1;
        };
    }, [tab, statusFilter, activeFilters, sortValue, page, listReloadKey, setSearchParams]);

    const responseCounts = useMemo(() => {
        const counts = {};
        responses.forEach((response) => {
            const key = String(response.requestId);
            counts[key] = (counts[key] || 0) + 1;
        });
        return counts;
    }, [responses]);

    const requestStats = useMemo(() => {
        const stats = {};
        requests.forEach((request) => {
            stats[String(request.id)] = {
                needed: Number(request.studentCount) || 0,
                total: 0,
                accepted: 0,
            };
        });
        responses.forEach((response) => {
            const item = stats[String(response.requestId)];
            if (!item) return;
            item.total += 1;
            if (response.status === 'ACCEPTED') item.accepted += 1;
        });
        return stats;
    }, [requests, responses]);

    const hasUpdatedAt = useMemo(
        () => requests.some((request) => request.updatedAt || request.lastModified || request.modifiedAt),
        [requests],
    );

    const hasResponseDates = useMemo(
        () => responses.some((response) => responseDateValue(response)),
        [responses],
    );

    const requestSortOptions = useMemo(() => [
        { id: 'default', label: REQUEST_SORT_DEFINITIONS.default.label },
        { id: 'newest', label: REQUEST_SORT_DEFINITIONS.newest.label },
        { id: 'oldest', label: REQUEST_SORT_DEFINITIONS.oldest.label },
        { id: 'responses', label: REQUEST_SORT_DEFINITIONS.responses.label },
        { id: 'title', label: REQUEST_SORT_DEFINITIONS.title.label },
        ...(hasUpdatedAt ? [{ id: 'updated', label: REQUEST_SORT_DEFINITIONS.updated.label }] : []),
    ], [hasUpdatedAt]);

    const responseSortOptions = useMemo(() => [
        { id: 'request', label: 'По заявке' },
        { id: 'status', label: 'По статусу' },
        ...(hasResponseDates ? [{ id: 'newest', label: 'Сначала новые' }] : []),
    ], [hasResponseDates]);

    const filteredResponses = useMemo(() => {
        let rows = responseRequestFilter
            ? responses.filter((response) => String(response.requestId) === String(responseRequestFilter))
            : [...responses];

        if (responseStatusFilter) {
            rows = rows.filter((response) => response.status === responseStatusFilter);
        }

        if (responseSortValue === 'newest') {
            rows.sort((first, second) => sortResponseDate(second) - sortResponseDate(first));
        } else if (responseSortValue === 'status') {
            const order = { PENDING: 0, ACCEPTED: 1, REJECTED: 2 };
            rows.sort((first, second) => (
                (order[first.status] ?? 9) - (order[second.status] ?? 9)
            ));
        } else {
            rows.sort((first, second) => (
                String(first.requestTitle || '').localeCompare(String(second.requestTitle || ''), 'ru')
            ));
        }

        return rows;
    }, [responses, responseRequestFilter, responseStatusFilter, responseSortValue]);

    const activeResponseRequest = useMemo(
        () => requests.find((request) => String(request.id) === String(responseRequestFilter)) || null,
        [requests, responseRequestFilter],
    );

    const responseErrorCount = useMemo(
        () => Object.values(responseStates).filter((state) => state === 'error').length,
        [responseStates],
    );

    const activeFilterCount = useMemo(
        () => countActiveRequestFilters(activeFilters),
        [activeFilters],
    );

    const activeFilterChips = useMemo(
        () => buildActiveRequestFilterChips(activeFilters, { cities, specialities, companies }),
        [activeFilters, cities, specialities, companies],
    );

    const handleTabChange = (nextTab) => {
        const next = nextTab === 'responses' ? 'responses' : 'requests';
        commitUrlState({ tab: next }, { resetPage: true });
        setNotice('');
        setActionError('');
        if (next !== 'requests') setFilterPanelOpen(false);
    };

    const handleStatusChange = (nextStatus) => {
        const nextFilters = nextStatus === 'DRAFT'
            ? { ...activeFilters, publishedFrom: '', publishedTo: '' }
            : activeFilters;
        commitUrlState({ status: nextStatus, filters: nextFilters }, { resetPage: true });
        setFilterPanelOpen(false);
        setNotice('');
        setActionError('');
    };

    const handleSortChange = (nextSort) => {
        commitUrlState({ sortValue: nextSort }, { resetPage: true });
    };

    const handleNewResponsesChange = (nextValue) => {
        commitUrlState({
            filters: { ...activeFilters, hasNewResponses: nextValue },
        }, { resetPage: true });
    };

    const handleApplyFilters = (nextFilters) => {
        const safeFilters = statusFilter === 'DRAFT'
            ? { ...nextFilters, publishedFrom: '', publishedTo: '' }
            : nextFilters;
        commitUrlState({ filters: safeFilters }, { resetPage: true });
        setFilterPanelOpen(false);
        setNotice('');
        setActionError('');
    };

    const resetFilters = ({ includeStatus = false } = {}) => {
        const patch = { filters: emptyRequestFilterValues() };
        if (includeStatus) patch.status = '';
        commitUrlState(patch, { resetPage: true });
        setFilterPanelOpen(false);
        setNotice('');
        setActionError('');
    };

    const handleRemoveFilterChip = (chipKey) => {
        commitUrlState({
            filters: removeRequestFilterChip(activeFilters, chipKey),
        }, { resetPage: true });
    };

    const handlePageChange = (nextPage) => {
        if (!Number.isInteger(nextPage) || nextPage < 1 || nextPage === page) return;
        commitUrlState({ page: nextPage });
    };

    const closeFilterPanel = useCallback(() => {
        setFilterPanelOpen(false);
        filterButtonRef.current?.focus?.();
    }, []);

    const handleOpenResponses = (request) => {
        setResponseStatusFilter('');
        setResponseRequestFilter(request?.id == null ? '' : String(request.id));
        setNotice('');
        setActionError('');
        commitUrlState({ tab: 'responses' }, { resetPage: true });
        setFilterPanelOpen(false);
    };

    const handleClearResponseRequest = () => {
        setResponseRequestFilter('');
    };

    async function handleCloseRequest(request) {
        if (!request?.id || String(request?.status || '').toUpperCase() !== 'OPEN') return;
        const requestId = String(request.id);
        setClosingId(requestId);
        setNotice('');
        setActionError('');
        try {
            await closeRecruitmentRequest(request.id);
            setRequests((current) => current.map((row) => (
                String(row.id) === requestId ? { ...row, status: 'CLOSED' } : row
            )));
            setPageRequests((current) => (
                statusFilter === 'OPEN'
                    ? current.filter((row) => String(row.id) !== requestId)
                    : current.map((row) => (
                        String(row.id) === requestId ? { ...row, status: 'CLOSED' } : row
                    ))
            ));
            setListReloadKey((current) => current + 1);
            setNotice('Заявка закрыта');
        } catch (closeError) {
            setActionError(closeError?.message || 'Не удалось закрыть заявку');
        } finally {
            setClosingId(null);
        }
    }

    function handleDeleteRequest(request) {
        if (!request?.id || deletingId != null) return;
        setNotice('');
        setActionError('');
        setDeleteTarget(request);
    }

    async function confirmDeleteRequest() {
        const request = deleteTarget;
        if (!request?.id || deletingId != null) return;
        const isDraft = String(request.status || '').toUpperCase() === 'DRAFT';

        const requestId = String(request.id);
        setDeletingId(requestId);
        setNotice('');
        setActionError('');
        try {
            await deleteRecruitmentRequest(request.id);
            setRequests((current) => current.filter((row) => String(row.id) !== requestId));
            setPageRequests((current) => current.filter((row) => String(row.id) !== requestId));
            setResponses((current) => current.filter((row) => String(row.requestId) !== requestId));
            setResponseStates((current) => {
                const next = { ...current };
                delete next[requestId];
                return next;
            });
            setResponseRequestFilter((current) => (current === requestId ? '' : current));
            setListReloadKey((current) => current + 1);
            setNotice(isDraft ? 'Черновик удалён' : 'Заявка удалена');
        } catch (deleteError) {
            setActionError(deleteError?.message || (isDraft ? 'Не удалось удалить черновик' : 'Не удалось удалить заявку'));
        } finally {
            setDeletingId(null);
            setDeleteTarget(null);
        }
    }

    async function handleDecision(response, accept) {
        if (!response || response.id == null || response.requestId == null) return;
        if (response.status !== 'PENDING' || response.request?.status !== 'OPEN') return;

        const stats = requestStats[String(response.requestId)];
        if (accept && stats && stats.needed > 0 && stats.accepted >= stats.needed) {
            setActionError('Все места по заявке уже заняты');
            return;
        }

        setBusyResponseId(response.id);
        setNotice('');
        setActionError('');
        try {
            await decideRecruitmentResponse(response.requestId, response.id, accept);
            setResponses((current) => current.map((row) => (
                String(row.id) === String(response.id)
                    && String(row.requestId) === String(response.requestId)
                    ? { ...row, status: accept ? 'ACCEPTED' : 'REJECTED' }
                    : row
            )));
            setNotice(accept ? 'Отклик принят' : 'Отклик отклонён');
        } catch (decisionError) {
            setActionError(decisionError?.message || 'Не удалось обновить отклик');
        } finally {
            setBusyResponseId(null);
        }
    }

    const deleteTargetIsDraft = String(deleteTarget?.status || '').toUpperCase() === 'DRAFT';

    return (
        <div className="requestsPage">
            <Header />
            <main className="requestsPage__main">
                <header className="requestsPage__head">
                    <h1 className="requestsPage__title">Мои заявки</h1>
                    <Link className="requestsPage__create" to="/recruitment-requests/new">
                        <PlusIcon />
                        Создать заявку
                    </Link>
                </header>

                <RequestsTabs
                    active={tab}
                    onChange={handleTabChange}
                    responsesCount={responses.length}
                />

                <Toast key={`notice:${notice}`} message={notice} onClose={() => setNotice('')} />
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
                        key="truncated-responses"
                        message={`Отклики загружены для первых ${MAX_REQUESTS_WITH_RESPONSES} заявок.`}
                        tone="info"
                    />
                ) : null}
                {responseErrorCount > 0 ? (
                    <Toast
                        key={`response-errors:${responseErrorCount}`}
                        message={`Не удалось загрузить отклики по ${responseErrorCount} заявкам — список может быть неполным.`}
                        tone="warning"
                    />
                ) : null}

                {tab === 'requests' ? (
                    <>
                        <RequestFilters
                            filters={REQUEST_STATUS_TABS}
                            active={statusFilter}
                            onChange={handleStatusChange}
                            ariaLabel="Фильтр заявок"
                            sortValue={sortValue}
                            sortOptions={requestSortOptions}
                            onSortChange={handleSortChange}
                            filtersButton={(
                                <button
                                    ref={filterButtonRef}
                                    type="button"
                                    className={`requestsPage__filtersButton${activeFilterCount > 0 ? ' has-active' : ''}`}
                                    aria-haspopup="dialog"
                                    aria-expanded={filterPanelOpen}
                                    aria-controls="requests-filter-panel"
                                    onClick={() => setFilterPanelOpen((current) => !current)}
                                >
                                    <FilterIcon />
                                    <span>{`Фильтры (${activeFilterCount})`}</span>
                                </button>
                            )}
                        />

                        <div className="requestsPage__quickRow">
                            <span className="requestsPage__quickLabel" id="requests-new-responses-label">
                                Новые отклики
                            </span>
                            <div
                                className="ds-list-filters"
                                role="group"
                                aria-labelledby="requests-new-responses-label"
                            >
                                {NEW_RESPONSES_FILTERS.map((item) => (
                                    <button
                                        key={item.id || 'all'}
                                        type="button"
                                        className="ds-button ds-button--ghost"
                                        aria-pressed={activeFilters.hasNewResponses === item.id}
                                        onClick={() => handleNewResponsesChange(item.id)}
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <ActiveFilterChips
                            chips={activeFilterChips}
                            onRemove={handleRemoveFilterChip}
                            onReset={() => resetFilters()}
                        />

                        {listLoading ? (
                            <RequestListSkeleton />
                        ) : listError ? (
                            <EmptyState
                                title="Не удалось загрузить заявки"
                                description={listError}
                                action={(
                                    <button
                                        type="button"
                                        className="requestsPage__emptyCreate"
                                        onClick={() => setListReloadKey((current) => current + 1)}
                                    >
                                        Повторить
                                    </button>
                                )}
                            />
                        ) : pageRequests.length > 0 ? (
                            <>
                                <div className="requestsPage__grid">
                                    {pageRequests.map((request) => (
                                        <RequestCard
                                            key={request.id}
                                            request={request}
                                            specialities={specialities}
                                            cities={cities}
                                            responsesCount={responseCounts[String(request.id)] || 0}
                                            responsesState={responseStates[String(request.id)]}
                                            onOpenResponses={handleOpenResponses}
                                            onCloseRequest={handleCloseRequest}
                                            onDeleteRequest={handleDeleteRequest}
                                            closing={closingId === String(request.id)}
                                            deleting={deletingId === String(request.id)}
                                            highlighted={Boolean(highlightTarget && (
                                                highlightTarget.id
                                                    ? String(request.id) === highlightTarget.id
                                                    : requestTitle(request, specialities) === highlightTarget.title
                                            ))}
                                        />
                                    ))}
                                </div>
                                <RequestPagination
                                    page={page}
                                    totalPages={pageInfo.totalPages}
                                    onChange={handlePageChange}
                                />
                            </>
                        ) : activeFilterCount > 0 || statusFilter ? (
                            <EmptyState
                                title="По выбранным фильтрам заявок нет"
                                description="Измените условия поиска или сбросьте фильтры."
                                action={(
                                    <button
                                        type="button"
                                        className="requestsPage__emptyCreate"
                                        onClick={() => resetFilters({ includeStatus: true })}
                                    >
                                        Сбросить фильтры
                                    </button>
                                )}
                            />
                        ) : (
                            <EmptyState
                                title="У вас пока нет заявок"
                                description="Опубликуйте заявку, чтобы студенты могли откликнуться."
                                action={(
                                    <Link className="requestsPage__emptyCreate" to="/recruitment-requests/new">
                                        Создать заявку
                                    </Link>
                                )}
                            />
                        )}
                    </>
                ) : null}

                {tab === 'responses' ? (
                    <>
                        {loading ? <p className="requestsPage__loading" role="status">Загрузка заявок…</p> : null}
                        {!loading && workspaceError ? (
                            <EmptyState
                                title="Не удалось загрузить заявки"
                                description={workspaceError}
                                action={(
                                    <button type="button" className="requestsPage__emptyCreate" onClick={load}>
                                        Повторить
                                    </button>
                                )}
                            />
                        ) : null}
                        {!loading && !workspaceError ? (
                            <>
                                <RequestFilters
                                    filters={RESPONSE_FILTERS}
                                    active={responseStatusFilter}
                                    onChange={setResponseStatusFilter}
                                    ariaLabel="Фильтр откликов"
                                    sortValue={responseSortValue}
                                    sortOptions={responseSortOptions}
                                    onSortChange={setResponseSortValue}
                                />

                                {responseRequestFilter ? (
                                    <div className="requestsPage__scope">
                                        <span>
                                            Отклики по заявке:
                                            {' '}
                                            <strong>
                                                {activeResponseRequest
                                                    ? requestTitle(activeResponseRequest, specialities)
                                                    : 'выбранная заявка'}
                                            </strong>
                                        </span>
                                        <button type="button" onClick={handleClearResponseRequest}>
                                            Показать все
                                        </button>
                                    </div>
                                ) : null}

                                {filteredResponses.length > 0 ? (
                                    <ResponsesList
                                        responses={filteredResponses}
                                        requestStats={requestStats}
                                        busyId={busyResponseId}
                                        onDecision={handleDecision}
                                    />
                                ) : responses.length === 0 ? (
                                    <EmptyState
                                        title={responseRequestFilter ? 'По этой заявке пока нет откликов' : 'У вас пока нет откликов'}
                                        description={responseRequestFilter
                                            ? 'Когда студенты откликнутся на эту заявку, они появятся здесь.'
                                            : 'Когда студенты откликнутся на ваши заявки, они появятся здесь.'}
                                    />
                                ) : (
                                    <EmptyState
                                        title="Откликов с таким фильтром нет"
                                        description="Измените фильтр, чтобы увидеть остальные отклики."
                                        action={(
                                            <button
                                                type="button"
                                                className="requestsPage__emptyCreate"
                                                onClick={() => {
                                                    setResponseStatusFilter('');
                                                    setResponseRequestFilter('');
                                                }}
                                            >
                                                Показать все
                                            </button>
                                        )}
                                    />
                                )}
                            </>
                        ) : null}
                    </>
                ) : null}
            </main>

            {tab === 'requests' && filterPanelOpen ? (
                <RequestFilterPanel
                    status={statusFilter}
                    filters={activeFilters}
                    cities={cities}
                    specialities={specialities}
                    companies={companies}
                    onApply={handleApplyFilters}
                    onReset={() => resetFilters()}
                    onClose={closeFilterPanel}
                />
            ) : null}

            <ConfirmModal
                open={Boolean(deleteTarget)}
                title={deleteTargetIsDraft ? 'Удалить черновик?' : 'Удалить заявку?'}
                description={deleteTargetIsDraft
                    ? 'Черновик будет удалён без возможности восстановления.'
                    : 'Заявка будет удалена. Это действие нельзя отменить.'}
                confirmLabel={deleteTargetIsDraft ? 'Удалить черновик' : 'Удалить заявку'}
                busyLabel="Удаление…"
                busy={deletingId != null}
                onCancel={() => {
                    if (deletingId == null) setDeleteTarget(null);
                }}
                onConfirm={confirmDeleteRequest}
            />
        </div>
    );
};

export default RecruiterRequestsPage;
