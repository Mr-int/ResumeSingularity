import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import Header from '../components/header/Header.jsx';
import RecruitmentRequestForm from '../components/recruitment/RecruitmentRequestForm.jsx';
import { getStoredRole } from '../services/authApi.js';
import { getRecruiterMe, getStudentMe } from '../services/getApi.js';
import { getAllSkills, getAllSpecialities } from '../services/studentApi.js';
import {
    closeRecruitmentRequest,
    getRecruitmentRequest,
    listCatalogCities,
    listRecruitmentResponses,
    publishRecruitmentDraft,
    respondToRecruitment,
    updateRecruitmentRequest,
} from '../services/recruitmentApi.js';
import {
    COOPERATION_FORMAT,
    ENGAGEMENT,
    PAPERWORK,
    REQUEST_STATUS,
    RESPONSE_STATUS,
    WEEKLY_LOAD,
    belongsToUser,
    draftPayloadFromForm,
    formFromRequest,
    formatWhen,
    labelOf,
    namesById,
    payloadFromForm,
} from './catalogFormat.js';
import { errorTypeOf, logDebug109 } from '../utils/debug109.js';
import { resolveOwnResponse } from '../utils/release109Logic.js';
import {
    clearRequestDraft,
    readRequestDraft,
    requestDraftKey,
    writeRequestDraft,
} from '../utils/recruitmentDraft.js';
import { userFacingError } from '../utils/userFacingError.js';
import { isRequestExpired } from '../components/recruitment/requests/requestUtils.js';
import './catalog.css';

const readyLabel = (value) => {
    if (value === true) return 'Да';
    if (value === false) return 'Нет';
    return 'Не указано';
};

const AUTOSAVE_DELAY_MS = 1200;

const RecruitmentRequestPage = () => {
    const { id } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const role = getStoredRole();
    const isRecruiter = role === 'RECRUITER';
    const isStudent = role === 'STUDENT';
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
    const [saving, setSaving] = useState(false);
    const [editing, setEditing] = useState(false);
    const generation = useRef(0);
    const expiredCloseAttemptedRef = useRef(new Set());
    const autosaveTimerRef = useRef(null);
    const autosaveStoppedRef = useRef(false);
    const inFlightRef = useRef(null);
    const skipNextAutosaveRef = useRef(false);

    const load = useCallback(async () => {
        const token = generation.current + 1;
        generation.current = token;
        setLoading(true);
        setError('');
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
        const nextForm = localDraft?.form ? { ...rowForm, ...localDraft.form } : rowForm;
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
    const draft = requestStatus === 'DRAFT';
    const archived = requestStatus === 'ARCHIVED';
    const expired = isRequestExpired(request);
    const open = requestStatus === 'OPEN' && !expired;
    const needed = Number(request?.studentCount) || 0;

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
        if (!location.state?.editRequest || !request || !canManage) return;
        setEditing(true);
        navigate(location.pathname, { replace: true, state: null });
    }, [canManage, location.pathname, location.state, navigate, request]);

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
        if (!canManage || archived || !form) return undefined;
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
            const promise = updateRecruitmentRequest(id, payload)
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
    }, [form, canManage, archived, draft, id]);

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
        try {
            await waitForAutosave();
            const sourceForm = form;
            const payload = draft ? draftPayloadFromForm(sourceForm) : payloadFromForm(sourceForm);
            const saved = await updateRecruitmentRequest(id, payload);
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

    async function handlePublish() {
        if (!canManage || !draft) return;
        stopAutosave();
        setSaving(true);
        setNotice('');
        setError('');
        let draftSaved = false;
        try {
            await waitForAutosave();
            // Публикация требует полной заявки: проверяем её до любого запроса.
            const payload = payloadFromForm(form);
            await updateRecruitmentRequest(id, payload);
            draftSaved = true;
            await publishRecruitmentDraft(id);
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
            await respondToRecruitment(id);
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

    return (
        <div className="catalog">
            <Header />
            <main className="catalog__main catalog__main--detail">
                <p><Link className="catalog__back" to="/recruitment-requests">← Лента предложений</Link></p>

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
                                <p className="catalog__eyebrow">{labelOf(REQUEST_STATUS, expired ? 'CLOSED' : request.status)}</p>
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

                        {canManage && !archived ? (
                            <div className="catalog__actions catalog__detailActions">
                                {!draft ? <button type="button" className="catalog__btn catalog__btn--detailEditAction" disabled={saving} onClick={() => setEditing(true)}>Редактировать</button> : null}
                                {draft ? <button type="button" className="catalog__btn" disabled={saving} onClick={handlePublish}>Опубликовать</button> : null}
                                {open ? <button type="button" className="catalog__btn catalog__btn--detailCloseAction" disabled={saving} onClick={handleClose}>Закрыть предложение</button> : null}
                            </div>
                        ) : null}

                        {isStudent ? (
                            <section className="catalog__block catalog__detailStudentResponse">
                                <h2 className="catalog__blockTitle">Мой отклик</h2>
                                {!cardReady ? (
                                    <p className="catalog__meta">Загрузка отклика…</p>
                                ) : !responsesLoaded ? (
                                    <>
                                        <p className="catalog__error" role="alert">
                                            Не удалось проверить, отправлен ли отклик. Повторите загрузку.
                                        </p>
                                        <div className="catalog__formActions">
                                            <button
                                                type="button"
                                                className="catalog__btn catalog__btn--ghost"
                                                onClick={load}
                                            >
                                                Повторить
                                            </button>
                                        </div>
                                    </>
                                ) : !cardId ? (
                                    <p className="catalog__meta">
                                        Не удалось определить карточку студента. Обновите страницу.
                                    </p>
                                ) : ownResponse ? (
                                    <p>
                                        <span className={`catalog__status catalog__status--${ownResponse.status || 'PENDING'}`}>
                                            {labelOf(RESPONSE_STATUS, ownResponse.status)}
                                        </span>
                                    </p>
                                ) : (
                                    <>
                                        <p className="catalog__meta">
                                            {open ? 'Откликнитесь, если заявка вам подходит.' : 'Заявка недоступна для отклика.'}
                                        </p>
                                        <div className="catalog__formActions">
                                            <button
                                                type="button"
                                                className="catalog__btn"
                                                disabled={saving || !open}
                                                onClick={handleRespond}
                                            >
                                                {saving ? 'Отправка…' : 'Откликнуться'}
                                            </button>
                                        </div>
                                    </>
                                )}
                            </section>
                        ) : null}

                        {canManage && !archived && form && (draft || editing) ? (
                            <section className="catalog__block catalog__detailEdit">
                                <h2 className="catalog__blockTitle">
                                    {draft ? 'Черновик — можно сохранить неполным' : 'Редактирование'}
                                </h2>
                                <form onSubmit={handleSave} noValidate={draft}>
                                    <RecruitmentRequestForm
                                        form={form}
                                        onChange={setForm}
                                        specialities={specialities}
                                        cities={cities}
                                        skills={skills}
                                        disabled={saving}
                                        allowIncomplete={draft}
                                        actions={(
                                            <>
                                                <button
                                                    type="submit"
                                                    className="requestForm__primaryAction"
                                                    disabled={saving}
                                                >
                                                    {saving
                                                        ? 'Сохранение…'
                                                        : draft ? 'Сохранить черновик' : 'Сохранить'}
                                                </button>
                                                {draft ? (
                                                    <button
                                                        type="button"
                                                        className="requestForm__draftAction"
                                                        disabled={saving}
                                                        onClick={handlePublish}
                                                    >
                                                        Сохранить и опубликовать
                                                    </button>
                                                ) : null}
                                            </>
                                        )}
                                    />
                                </form>
                            </section>
                        ) : null}
                        </div>

                        {canManage ? (
                            <aside className="catalog__detailRight">
                                <h2 className="catalog__detailResponsesHeading">Отклики</h2>
                                <section className="catalog__block catalog__detailResponses catalog__detailResponses--empty" aria-label="Отклики">
                                    <p className="catalog__detailResponsesEmpty">Пока нет откликов</p>
                                </section>
                            </aside>
                        ) : null}
                    </article>
                ) : null}
            </main>
        </div>
    );
};

export default RecruitmentRequestPage;
