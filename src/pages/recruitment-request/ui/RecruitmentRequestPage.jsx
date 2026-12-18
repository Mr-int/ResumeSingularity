import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Header } from '../../../widgets/app-header/index.js';
import { RecruitmentRequestForm } from '../../../features/recruitment-save-draft/index.js';
import { getStoredRole } from '../../../entities/session/index.js';
import { getRecruiterMe } from '../../../entities/recruiter/index.js';
import { getStudentMe } from '../../../entities/student/index.js';
import { getAllSkills, getAllSpecialities } from '../../../entities/student/index.js';
import { closeRecruitmentRequest, getRecruitmentRequest, listCatalogCities, listRecruitmentResponses } from '../../../entities/recruitment-request/index.js';
import { publishRecruitmentRequest, saveRecruitmentRequest } from '../../../features/recruitment-publish/index.js';
import { sendRecruitmentResponse } from '../../../features/recruitment-respond/index.js';
import { decideRecruitmentResponse } from '../../../features/recruitment-decide-response/index.js';
import { COOPERATION_FORMAT, ENGAGEMENT, PAPERWORK, RESPONSE_STATUS, WEEKLY_LOAD, draftPayloadFromForm, formFromRequest, formatWhen, labelOf, namesById, payloadFromForm, validateRequestForm, validateRequestFormFields } from '../../../entities/recruitment-request/index.js';
import { belongsToCard as belongsToUser } from '../../../shared/lib/debug109/release109Logic.js';
import { errorTypeOf, logDebug109 } from '../../../shared/lib/debug109/debug109.js';
import { resolveOwnResponse } from '../../../shared/lib/debug109/release109Logic.js';
import { clearRequestDraft, readRequestDraft, requestDraftKey, writeRequestDraft } from '../../../entities/recruitment-request/index.js';
import { userFacingError } from '../../../shared/lib/userFacingError.js';
import { avatarTone, formatResponseDate, isRequestExpired, isRequestNotStarted, requestStatusMeta, responseDateValue, responseStatusMeta, studentInitials, studentName } from '../../../entities/recruitment-request/index.js';
import '../../../shared/styles/catalog.css';
import '../../../shared/styles/requestsPage.css';

const AUTOSAVE_DELAY_MS = 1200;

const RecruitmentRequestPage = () => {
    const { id } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const role = getStoredRole();
    const isRecruiter = role === 'RECRUITER';
    const isStudent = role === 'STUDENT';
    const handleCatalogBack = () => {
        if (location.key !== 'default') {
            navigate(-1);
            return;
        }

        navigate('/recruitment-requests');
    };
    const [cardId, setCardId] = useState(null);
    const [cardReady, setCardReady] = useState(false);
    const [request, setRequest] = useState(null);
    const [form, setForm] = useState(null);
    const [responses, setResponses] = useState([]);
    const [responsesLoaded, setResponsesLoaded] = useState(false);
    const [specialities, setSpecialities] = useState([]);
    const [cities, setCities] = useState([]);
    const [skills, setSkills] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [validationErrors, setValidationErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [busyResponseId, setBusyResponseId] = useState(null);
    const [responseActionError, setResponseActionError] = useState('');
    const [editing, setEditing] = useState(false);
    const generation = useRef(0);
    const expiredCloseAttemptedRef = useRef(new Set());
    const autosaveTimerRef = useRef(null);
    const autosaveStoppedRef = useRef(false);
    const inFlightRef = useRef(null);
    const skipNextAutosaveRef = useRef(false);
    const scrollToErrorRef = useRef(false);

    const load = useCallback(async () => {
        const token = generation.current + 1;
        generation.current = token;
        setLoading(true);
        setError('');
        setValidationErrors({});
        setResponsesLoaded(false);

        // Заявка — обязательный запрос, остальные данные не должны ломать страницу.
        const [requestResult, responseResult, specialityResult, cityResult, skillResult] = await Promise.allSettled([
            getRecruitmentRequest(id),
            listRecruitmentResponses(id, { skipAuthRedirect: true, skipSessionClearOn403: true }),
            getAllSpecialities(),
            listCatalogCities(),
            getAllSkills(),
        ]);

        if (generation.current !== token) return;

        if (requestResult.status !== 'fulfilled') {
            setRequest(null);
            setForm(null);
            setResponses([]);
            setResponsesLoaded(false);
            setError(userFacingError(requestResult.reason, 'Заявка не найдена'));
            setLoading(false);
            logDebug109(() => ({
                scenario: 'requestPage.open',
                stage: 'requestPage.request.result',
                endpoint: 'recruitment-requests/{id}',
                ok: false,
                errorType: errorTypeOf(requestResult.reason),
                ids: { requestId: id },
                flags: { loading: false },
            }));
            return;
        }

        const row = requestResult.value;
        const responsesOk = responseResult.status === 'fulfilled';
        const rowForm = formFromRequest(row);
        const localDraft = readRequestDraft(requestDraftKey(id));
        const nextForm = localDraft?.form
            // Компания приходит с сервера (у работодателя — из профиля) и не должна
            // перекрываться старым локальным снимком формы.
            ? { ...rowForm, ...localDraft.form, companyName: rowForm.companyName }
            : rowForm;
        setRequest(row);
        setForm(nextForm);
        setEditing(false);
        skipNextAutosaveRef.current = true;
        autosaveStoppedRef.current = false;
        setResponses(responsesOk ? responseResult.value || [] : []);
        setResponsesLoaded(responsesOk);
        setSpecialities(specialityResult.status === 'fulfilled' ? specialityResult.value || [] : []);
        setCities(cityResult.status === 'fulfilled' ? cityResult.value || [] : []);
        setSkills(skillResult.status === 'fulfilled' ? skillResult.value || [] : []);
        setLoading(false);
        logDebug109(() => ({
            scenario: 'requestPage.open',
            stage: 'requestPage.request.result',
            endpoint: 'recruitment-requests/{id}',
            ok: true,
            ids: { requestId: id },
            flags: {
                loading: false,
                responsesLoaded: responsesOk,
                responsesCount: responsesOk ? (responseResult.value || []).length : 0,
                hasResponse: responsesOk && (responseResult.value || []).length > 0,
                status: row?.status || null,
            },
        }));
    }, [id]);

    useEffect(() => {
        load();
        return () => {
            generation.current += 1;
        };
    }, [load]);

    useEffect(() => {
        if (!isRecruiter && !isStudent) {
            setCardId(null);
            setCardReady(true);
            return undefined;
        }
        let cancelled = false;
        setCardReady(false);
        const loadCard = isRecruiter ? getRecruiterMe() : getStudentMe();
        loadCard
            .then((card) => {
                if (cancelled) return;
                const next = card?.id;
                setCardId(next == null || next === '' ? null : String(next));
                setCardReady(true);
                logDebug109(() => ({
                    scenario: isRecruiter ? 'recruiterMe.load' : 'studentMe.load',
                    stage: 'requestPage.card.load',
                    ok: true,
                    ids: { cardId: next },
                    flags: { cardReady: true, cardIdKnown: next != null && next !== '' },
                }));
            })
            .catch((err) => {
                if (cancelled) return;
                setCardId(null);
                setCardReady(true);
                logDebug109(() => ({
                    scenario: isRecruiter ? 'recruiterMe.load' : 'studentMe.load',
                    stage: 'requestPage.card.load',
                    ok: false,
                    errorType: errorTypeOf(err),
                    flags: { cardReady: true, cardIdKnown: false },
                }));
            });
        return () => {
            cancelled = true;
        };
    }, [isRecruiter, isStudent]);

    // Неизвестный владелец или неизвестная карточка не дают права управления.
    const canManage = isRecruiter && cardReady && belongsToUser(request, cardId);
    const requestStatus = String(request?.status || '').toUpperCase();
    // Старые записи со снятым статусом архива доступны только для чтения.
    const legacyArchived = requestStatus === 'ARCHIVED';
    const effectiveStatus = legacyArchived ? 'CLOSED' : requestStatus;
    const draft = effectiveStatus === 'DRAFT';
    const expired = isRequestExpired(request);
    const notStarted = isRequestNotStarted(request);
    const open = effectiveStatus === 'OPEN' && !expired && !notStarted;
    const canReviewResponses = canManage && !draft && !legacyArchived;
    const canEditRequest = canManage && !legacyArchived && effectiveStatus !== 'CLOSED';
    const editMode = canEditRequest && (draft || editing);
    const acceptedResponses = responses.filter((response) => String(response?.status || '').toUpperCase() === 'ACCEPTED').length;
    const needed = Number(request?.studentCount) || 0;

    useEffect(() => {
        if (editMode) window.scrollTo({ top: 0, behavior: 'smooth' });
    }, [editMode]);

    useEffect(() => {
        if (!scrollToErrorRef.current) return undefined;
        scrollToErrorRef.current = false;
        const target = document.querySelector('.requestForm [aria-invalid="true"]');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return undefined;
    }, [validationErrors]);

    useEffect(() => {
        if (!canManage || !expired || expiredCloseAttemptedRef.current.has(String(id))) return undefined;
        expiredCloseAttemptedRef.current.add(String(id));
        let cancelled = false;
        closeRecruitmentRequest(id)
            .then(() => {
                if (!cancelled) {
                    setRequest((current) => current ? { ...current, status: 'CLOSED' } : current);
                }
            })
            .catch((closeError) => {
                console.error('[Recruitment] expired request close failed', closeError);
            });
        return () => {
            cancelled = true;
        };
    }, [canManage, expired, id]);

    useEffect(() => {
        if (!location.state?.editRequest || !request) return;
        if (!canEditRequest) {
            // Закрытую заявку редактировать нельзя — сбрасываем запрос на редактирование.
            navigate(location.pathname, { replace: true, state: null });
            return;
        }
        setEditing(true);
        navigate(location.pathname, { replace: true, state: null });
    }, [canEditRequest, location.pathname, location.state, navigate, request]);

    useEffect(() => {
        const message = location.state?.notice;
        if (!message) return;
        setNotice(message);
        navigate(location.pathname, { replace: true, state: null });
    }, [location.pathname, location.state, navigate]);

    // Неизвестное состояние карточки/откликов не превращается в «отклика нет».
    const ownResponseState = resolveOwnResponse({
        responses,
        responsesLoaded,
        cardReady,
        cardId: isStudent ? cardId : null,
    });
    const ownResponse = ownResponseState.response;
    const ownResponseKnown = ownResponseState.state !== 'unknown';

    useEffect(() => {
        if (!canManage || legacyArchived || !form) return undefined;
        if (skipNextAutosaveRef.current) {
            skipNextAutosaveRef.current = false;
            return undefined;
        }
        if (autosaveStoppedRef.current) return undefined;

        writeRequestDraft(requestDraftKey(id), form);

        const timer = window.setTimeout(async () => {
            autosaveTimerRef.current = null;
            if (autosaveStoppedRef.current || !draft) return;
            if (inFlightRef.current) {
                try {
                    await inFlightRef.current;
                } catch {
                    // Следующая попытка перезапишет актуальным состоянием формы.
                }
            }
            if (autosaveStoppedRef.current) return;
            let payload;
            try {
                payload = draftPayloadFromForm(form);
            } catch {
                return;
            }
            const promise = saveRecruitmentRequest(id, payload)
                .catch((saveError) => {
                    console.error('[Recruitment] draft autosave failed', saveError);
                })
                .finally(() => {
                    if (inFlightRef.current === promise) inFlightRef.current = null;
                });
            inFlightRef.current = promise;
        }, AUTOSAVE_DELAY_MS);

        autosaveTimerRef.current = timer;
        return () => {
            if (autosaveTimerRef.current === timer) {
                window.clearTimeout(timer);
                autosaveTimerRef.current = null;
            }
        };
    }, [form, canManage, legacyArchived, draft, id]);

    async function waitForAutosave() {
        if (inFlightRef.current) {
            try {
                await inFlightRef.current;
            } catch {
                // Основной сценарий покажет свою ошибку.
            }
        }
    }

    function stopAutosave() {
        autosaveStoppedRef.current = true;
        if (autosaveTimerRef.current) {
            window.clearTimeout(autosaveTimerRef.current);
            autosaveTimerRef.current = null;
        }
    }

    useEffect(() => {
        if (!cardReady || !request) return;
        logDebug109(() => ({
            scenario: 'requestPage.ownerDecision',
            stage: 'requestPage.owner.check',
            ok: true,
            ids: {
                requestId: id,
                cardId,
                recruiterId: request?.recruiterId,
            },
            flags: {
                cardReady: true,
                cardIdKnown: Boolean(cardId),
                canManage,
                decision: canManage ? 'manage' : 'readonly',
            },
        }));
    }, [cardReady, cardId, canManage, request, id]);

    useEffect(() => {
        if (!isStudent || !cardReady) return;
        logDebug109(() => ({
            scenario: 'response.status',
            stage: 'requestPage.ownResponse.check',
            ok: true,
            ids: {
                cardId,
                responseId: ownResponse?.id,
                studentId: ownResponse?.studentId,
            },
            flags: {
                ownResponseFound: Boolean(ownResponse),
                responseStatus: ownResponse?.status || null,
                cardIdKnown: Boolean(cardId),
                responsesLoaded,
                state: ownResponseState.state,
            },
        }));
    }, [cardReady, cardId, ownResponse, responsesLoaded, ownResponseState.state, isStudent]);

    async function handleSave(event) {
        event.preventDefault();
        stopAutosave();
        setSaving(true);
        setNotice('');
        setError('');
        setValidationErrors({});
        try {
            await waitForAutosave();
            const sourceForm = form;
            const payload = draft ? draftPayloadFromForm(sourceForm) : payloadFromForm(sourceForm);
            const saved = await saveRecruitmentRequest(id, payload);
            const nextForm = formFromRequest(saved);
            setRequest(saved);
            setForm(nextForm);
            skipNextAutosaveRef.current = true;
            clearRequestDraft(requestDraftKey(id));
            setNotice(draft ? 'Черновик сохранён' : 'Заявка сохранена');
            if (!draft) setEditing(false);
        } catch (err) {
            setError(userFacingError(err, 'Не удалось сохранить'));
        } finally {
            autosaveStoppedRef.current = false;
            setSaving(false);
        }
    }

    function handleFormChange(nextForm) {
        setValidationErrors((current) => {
            const keys = Object.keys(current);
            if (keys.length === 0) return current;
            const fresh = validateRequestFormFields(keys, nextForm);
            const next = {};
            let changed = false;
            keys.forEach((key) => {
                const message = fresh[key];
                if (!message) {
                    changed = true;
                    return;
                }
                next[key] = message;
                if (message !== current[key]) changed = true;
            });
            return changed ? next : current;
        });
        setForm(nextForm);
    }

    async function handlePublish() {
        if (!canManage || !draft) return;
        if (editMode) {
            const nextErrors = validateRequestForm(form);
            setValidationErrors(nextErrors);
            if (Object.keys(nextErrors).length > 0) {
                scrollToErrorRef.current = true;
                setNotice('');
                setError('');
                return;
            }
        }
        stopAutosave();
        setSaving(true);
        setNotice('');
        setError('');
        let draftSaved = false;
        try {
            await waitForAutosave();
            // Публикация требует полной заявки: проверяем её до любого запроса.
            const payload = payloadFromForm(form);
            await saveRecruitmentRequest(id, payload);
            draftSaved = true;
            await publishRecruitmentRequest(id);
            clearRequestDraft(requestDraftKey(id));
            await load();
            setNotice('Заявка опубликована');
            logDebug109(() => ({
                scenario: 'request.manage',
                stage: 'request.publish.result',
                ok: true,
                ids: { requestId: id },
            }));
        } catch (err) {
            if (draftSaved) await load();
            setError(userFacingError(err, 'Не удалось опубликовать черновик'));
            logDebug109(() => ({
                scenario: 'request.manage',
                stage: 'request.publish.result',
                ok: false,
                errorType: errorTypeOf(err),
                ids: { requestId: id },
            }));
        } finally {
            autosaveStoppedRef.current = false;
            setSaving(false);
        }
    }

    async function handleClose() {
        stopAutosave();
        setSaving(true);
        setNotice('');
        setError('');
        try {
            await closeRecruitmentRequest(id);
            clearRequestDraft(requestDraftKey(id));
            setNotice('Заявка закрыта. Уже принятые отклики остаются.');
            await load();
            logDebug109(() => ({
                scenario: 'request.manage',
                stage: 'request.close.result',
                ok: true,
                ids: { requestId: id },
            }));
        } catch (err) {
            setError(userFacingError(err, 'Не удалось закрыть заявку'));
            logDebug109(() => ({
                scenario: 'request.manage',
                stage: 'request.close.result',
                ok: false,
                errorType: errorTypeOf(err),
                ids: { requestId: id },
            }));
        } finally {
            setSaving(false);
        }
    }

    async function handleRespond() {
        if (!isStudent || !ownResponseKnown || ownResponse || !cardId || !open) return;
        setSaving(true);
        setNotice('');
        setError('');
        logDebug109(() => ({
            scenario: 'response.submit',
            stage: 'requestPage.response.submit',
            endpoint: 'recruitment-requests/{id}/responses',
            ok: true,
            ids: { requestId: id, cardId },
            flags: { loading: true, ownResponseBefore: Boolean(ownResponse) },
        }));
        try {
            await sendRecruitmentResponse(id);
            setNotice('Отклик отправлен');
            await load();
            logDebug109(() => ({
                scenario: 'response.submit',
                stage: 'requestPage.response.result',
                ok: true,
                ids: { requestId: id },
                flags: { loading: false },
            }));
        } catch (err) {
            if (err?.status === 409) {
                setNotice('Отклик на эту заявку уже есть — статус обновлён');
                await load();
            } else {
                setError(userFacingError(err, 'Не удалось откликнуться'));
            }
            logDebug109(() => ({
                scenario: 'response.submit',
                stage: 'requestPage.response.result',
                ok: false,
                errorType: errorTypeOf(err),
                note: err?.status === 409 ? 'duplicate response' : undefined,
                ids: { requestId: id },
                flags: { loading: false },
            }));
        } finally {
            setSaving(false);
        }
    }

    async function handleResponseDecision(response, accept) {
        if (!canReviewResponses || !response?.id) return;
        if (String(response.status || '').toUpperCase() !== 'PENDING') return;
        if (accept && needed > 0 && acceptedResponses >= needed) {
            setResponseActionError('Все места по заявке уже заняты');
            return;
        }

        setBusyResponseId(String(response.id));
        setResponseActionError('');
        setNotice('');
        try {
            await decideRecruitmentResponse(id, response.id, accept);
            setResponses((current) => current.map((item) => (
                String(item.id) === String(response.id)
                    ? { ...item, status: accept ? 'ACCEPTED' : 'REJECTED' }
                    : item
            )));
            setNotice(accept ? 'Отклик принят' : 'Отклик отклонён');
        } catch (decisionError) {
            setResponseActionError(userFacingError(
                decisionError,
                accept ? 'Не удалось принять отклик' : 'Не удалось отклонить отклик',
            ));
        } finally {
            setBusyResponseId(null);
        }
    }

    return (
        <div className={`catalog${editMode ? ' requestsPage' : ''}`}>
            <Header />
            {editMode ? (
                <main className="requestsPage__main">
                    <Link className="requestsPage__back" to="/recruitment-requests">← Вернуться к заявкам</Link>
                    <h1 className="requestsPage__createTitle">
                        {draft ? 'Черновик заявки' : 'Редактировать заявку'}
                    </h1>
                    {form ? (
                        <form onSubmit={handleSave} noValidate={draft}>
                            <RecruitmentRequestForm
                                form={form}
                                onChange={handleFormChange}
                                specialities={specialities}
                                cities={cities}
                                skills={skills}
                                disabled={saving}
                                allowIncomplete={draft}
                                companyReadOnly={isRecruiter}
                                errors={draft ? validationErrors : undefined}
                                error={error}
                                notice={notice}
                                actions={draft ? (
                                    <>
                                        <button type="button" className="requestForm__primaryAction" disabled={saving} onClick={handlePublish}>
                                            {saving ? 'Сохранение…' : 'Опубликовать'}
                                        </button>
                                        <button type="button" className="requestForm__draftAction" disabled={saving} onClick={handleSave}>
                                            Сохранить в черновик
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button type="submit" className="requestForm__primaryAction" disabled={saving}>
                                            {saving ? 'Сохранение…' : 'Сохранить'}
                                        </button>
                                        <button type="button" className="requestForm__draftAction" disabled={saving} onClick={() => setEditing(false)}>
                                            Отмена
                                        </button>
                                    </>
                                )}
                            />
                        </form>
                    ) : null}
                </main>
            ) : (
            <main className="catalog__main catalog__main--detail">
                <p>
                    <button type="button" className="catalog__back" onClick={handleCatalogBack}>
                        ← {isRecruiter ? 'В ленту заявок' : 'Назад'}
                    </button>
                </p>

                {error ? <p className="catalog__error" role="alert">{error}</p> : null}
                {error ? (
                    <div className="catalog__empty">
                        <button type="button" className="catalog__btn catalog__btn--ghost" onClick={load}>Повторить</button>
                    </div>
                ) : null}
                {notice ? <p className="catalog__ok" role="status">{notice}</p> : null}
                {loading ? <p className="catalog__note" role="status">Загрузка заявки…</p> : null}

                {request ? (
                    <article className="catalog__article catalog__article--detail">
                        <div className="catalog__detailLeft">
                        <header className="catalog__head catalog__detailHead">
                            <div className="catalog__headText">
                                <p className="catalog__eyebrow">{requestStatusMeta(expired ? 'CLOSED' : effectiveStatus).label}</p>
                                <h1 className="catalog__title">{request.companyName || request.requestTitle || request.title || 'Заявка'}</h1>
                                <p className="catalog__lead">
                                    {labelOf(ENGAGEMENT, request.engagement)} · {namesById(request.cityIds, cities)} · {labelOf(COOPERATION_FORMAT, request.cooperationFormat)} · {request.paid === true && request.salary != null ? `${request.salary} ₽/мес` : 'Без оплаты'}
                                </p>
                            </div>
                        </header>

                        <section className="catalog__block catalog__detailConditions">
                            <h2 className="catalog__blockTitle">Задачи и требования</h2>
                            <div className="catalog__detailCopy">
                                {request.tasks ? <p>{request.tasks}</p> : null}
                                {request.qualificationRequirements ? <p>{request.qualificationRequirements}</p> : null}
                                {request.workConditions ? <p>{request.workConditions}</p> : null}
                                <div className="catalog__detailCopyMeta">
                                    <p>
                                        {needed || '—'} студент · {labelOf(WEEKLY_LOAD, request.weeklyLoad)} · {labelOf(PAPERWORK, request.paperwork)}
                                    </p>
                                    <p>Набор до {formatWhen(request.publishedTo)}</p>
                                </div>
                                {request.scheduleNote ? <p>{request.scheduleNote}</p> : null}
                                {request.extraInfo ? <p>{request.extraInfo}</p> : null}
                            </div>
                        </section>

                        {canManage && !legacyArchived ? (
                            <div className="catalog__actions catalog__detailActions">
                                {!draft && canEditRequest ? <button type="button" className="catalog__btn catalog__btn--detailEditAction" disabled={saving} onClick={() => setEditing(true)}>Редактировать</button> : null}
                                {draft ? <button type="button" className="catalog__btn" disabled={saving} onClick={handlePublish}>Опубликовать</button> : null}
                                {open ? <button type="button" className="catalog__btn catalog__btn--detailCloseAction" disabled={saving} onClick={handleClose}>Закрыть предложение</button> : null}
                            </div>
                        ) : null}

                        {isStudent && cardReady && responsesLoaded && cardId && !ownResponse ? (
                            <div className="catalog__actions catalog__detailActions">
                                <button
                                    type="button"
                                    className="catalog__btn catalog__btn--white catalog__detailRespondAction"
                                    disabled={saving || !open}
                                    onClick={handleRespond}
                                >
                                    {saving ? 'Отправка…' : 'Откликнуться'}
                                </button>
                            </div>
                        ) : null}
                        </div>

                        {canManage ? (
                            <aside className="catalog__detailRight">
                                <h2 className="catalog__detailResponsesHeading">Отклики</h2>
                                <section
                                    className={`catalog__block catalog__detailResponses${responsesLoaded && responses.length === 0 ? ' catalog__detailResponses--empty' : ''}${responsesLoaded && responses.length > 0 ? ' catalog__detailResponses--filled' : ''}`}
                                    aria-label="Отклики"
                                >
                                    {responseActionError ? (
                                        <p className="catalog__detailResponseError" role="alert">{responseActionError}</p>
                                    ) : null}
                                    {!responsesLoaded ? (
                                        <div className="catalog__detailResponsesState" role={loading ? 'status' : 'alert'}>
                                            <p>{loading ? 'Загрузка откликов…' : 'Не удалось загрузить отклики'}</p>
                                            {!loading ? (
                                                <button type="button" className="catalog__detailResponsesRetry" onClick={load}>
                                                    Повторить
                                                </button>
                                            ) : null}
                                        </div>
                                    ) : responses.length === 0 ? (
                                        <p className="catalog__detailResponsesEmpty">Пока нет откликов</p>
                                    ) : (
                                        <ul className="catalog__detailResponseList">
                                            {responses.map((response, index) => {
                                                const status = responseStatusMeta(response?.status);
                                                const name = studentName(response);
                                                const studentId = response?.studentId;
                                                const date = formatResponseDate(responseDateValue(response));
                                                const studentPath = studentId == null
                                                    ? null
                                                    : `/profile/${encodeURIComponent(String(studentId))}`;
                                                return (
                                                    <li key={response?.id ?? `${studentId ?? 'student'}-${index}`} className="catalog__detailResponseItem">
                                                        <span className={`catalog__detailResponseAvatar catalog__detailResponseAvatar--${avatarTone(studentId || name)}`}>
                                                            {studentInitials(response)}
                                                        </span>
                                                        <div className="catalog__detailResponseInfo">
                                                            {studentPath ? (
                                                                <Link className="catalog__detailResponseName" to={studentPath}>{name}</Link>
                                                            ) : (
                                                                <span className="catalog__detailResponseName">{name}</span>
                                                            )}
                                                            <span className="catalog__detailResponseSpeciality">
                                                                {response?.speciality || response?.specialityName || 'Специальность не указана'}
                                                            </span>
                                                        </div>
                                                        <div className="catalog__detailResponseMeta">
                                                            <span className={`catalog__detailResponseStatus catalog__detailResponseStatus--${status.tone}`}>
                                                                {status.label}
                                                            </span>
                                                            {date ? <time className="catalog__detailResponseDate">{date}</time> : null}
                                                        </div>
                                                        {String(response?.status || '').toUpperCase() === 'PENDING' && canReviewResponses ? (
                                                            <div className="catalog__detailResponseActions">
                                                                <button
                                                                    type="button"
                                                                    className="catalog__detailResponseAction catalog__detailResponseAction--accept"
                                                                    aria-label="Принять отклик"
                                                                    title={needed > 0 && acceptedResponses >= needed ? 'Все места заняты' : 'Принять'}
                                                                    disabled={busyResponseId != null || (needed > 0 && acceptedResponses >= needed)}
                                                                    onClick={() => handleResponseDecision(response, true)}
                                                                >
                                                                    {busyResponseId === String(response.id) ? '…' : (
                                                                        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8" /></svg>
                                                                    )}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="catalog__detailResponseAction catalog__detailResponseAction--reject"
                                                                    aria-label="Отклонить отклик"
                                                                    title="Отклонить"
                                                                    disabled={busyResponseId != null}
                                                                    onClick={() => handleResponseDecision(response, false)}
                                                                >
                                                                    {busyResponseId === String(response.id) ? '…' : (
                                                                        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg>
                                                                    )}
                                                                </button>
                                                            </div>
                                                        ) : null}
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    )}
                                </section>
                            </aside>
                        ) : null}

                        {isStudent ? (
                            <aside className="catalog__detailRight">
                                <h2 className="catalog__detailResponsesHeading">Мой отклик</h2>
                                <section
                                    className="catalog__block catalog__detailResponses catalog__detailResponses--empty catalog__detailStudentResponse"
                                    aria-label="Мой отклик"
                                >
                                    {!cardReady ? (
                                        <p>Загрузка отклика…</p>
                                    ) : !responsesLoaded ? (
                                        <div className="catalog__detailResponsesState" role="alert">
                                            <p>Не удалось проверить, отправлен ли отклик. Повторите загрузку.</p>
                                            <button type="button" className="catalog__detailResponsesRetry" onClick={load}>
                                                Повторить
                                            </button>
                                        </div>
                                    ) : !cardId ? (
                                        <p>Не удалось определить карточку студента. Обновите страницу.</p>
                                    ) : ownResponse ? (
                                        <span className={`catalog__status catalog__status--${ownResponse.status || 'PENDING'}`}>
                                            {labelOf(RESPONSE_STATUS, ownResponse.status)}
                                        </span>
                                    ) : (
                                        <p>
                                            {open ? 'Откликнитесь, если заявка вам подходит.' : 'Заявка недоступна для отклика.'}
                                        </p>
                                    )}
                                </section>
                            </aside>
                        ) : null}
                    </article>
                ) : null}
            </main>
            )}
        </div>
    );
};

export default RecruitmentRequestPage;
