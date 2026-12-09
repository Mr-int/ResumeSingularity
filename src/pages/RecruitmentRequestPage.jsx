import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Header from '../components/header/Header.jsx';
import RecruitmentRequestForm from '../components/recruitment/RecruitmentRequestForm.jsx';
import { getStoredRole } from '../services/authApi.js';
import { getRecruiterMe, getStudentMe } from '../services/getApi.js';
import { getAllSkills, getAllSpecialities } from '../services/studentApi.js';
import {
    acceptRecruitmentResponse,
    archiveRecruitmentRequest,
    closeRecruitmentRequest,
    getRecruitmentRequest,
    listCatalogCities,
    listRecruitmentResponses,
    publishRecruitmentDraft,
    rejectRecruitmentResponse,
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
    withImmediateStart,
} from './catalogFormat.js';
import { errorTypeOf, logDebug109 } from '../utils/debug109.js';
import { resolveOwnResponse } from '../utils/release109Logic.js';
import {
    clearRequestDraft,
    readRequestDraft,
    requestDraftKey,
    writeRequestDraft,
} from '../utils/recruitmentDraft.js';
import './catalog.css';

const readyLabel = (value) => {
    if (value === true) return 'Да';
    if (value === false) return 'Нет';
    return 'Не указано';
};

const AUTOSAVE_DELAY_MS = 1200;

const RecruitmentRequestPage = () => {
    const { id } = useParams();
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
    const [responsesError, setResponsesError] = useState('');
    const [notice, setNotice] = useState('');
    const [saving, setSaving] = useState(false);
    const [busyId, setBusyId] = useState(null);
    const [draftNotice, setDraftNotice] = useState('');
    const generation = useRef(0);
    const autosaveTimerRef = useRef(null);
    const autosaveStoppedRef = useRef(false);
    const inFlightRef = useRef(null);
    const skipNextAutosaveRef = useRef(false);

    const load = useCallback(async () => {
        const token = generation.current + 1;
        generation.current = token;
        setLoading(true);
        setError('');
        setResponsesError('');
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
            setError(requestResult.reason?.message || 'Заявка не найдена');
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
        skipNextAutosaveRef.current = true;
        autosaveStoppedRef.current = false;
        setDraftNotice(localDraft?.form ? 'Восстановлен несохранённый черновик' : '');
        setResponses(responsesOk ? responseResult.value || [] : []);
        setResponsesLoaded(responsesOk);
        setResponsesError(
            responsesOk ? '' : 'Не удалось загрузить отклики. Обновите страницу, чтобы повторить.',
        );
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
    const draft = request?.status === 'DRAFT';
    const archived = request?.status === 'ARCHIVED';
    const open = request?.status === 'OPEN';
    const needed = Number(request?.studentCount) || 0;
    const accepted = responses.filter((row) => row?.status === 'ACCEPTED').length;
    const hasPlaces = accepted < needed;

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
        setDraftNotice('');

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
                setDraftNotice('Черновик сохранён локально');
                return;
            }
            const promise = updateRecruitmentRequest(id, payload)
                .then(() => setDraftNotice('Черновик сохранён'))
                .catch(() => setDraftNotice('Не удалось сохранить на сервере — черновик сохранён локально'))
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
            const sourceForm = withImmediateStart(form);
            const payload = draft ? draftPayloadFromForm(sourceForm) : payloadFromForm(sourceForm);
            const saved = await updateRecruitmentRequest(id, payload);
            const nextForm = formFromRequest(saved);
            setRequest(saved);
            setForm(nextForm);
            skipNextAutosaveRef.current = true;
            clearRequestDraft(requestDraftKey(id));
            setDraftNotice('');
            setNotice(draft ? 'Черновик сохранён' : 'Заявка сохранена');
        } catch (err) {
            setError(err.message || 'Не удалось сохранить');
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
            // Публикуем актуальную форму: сервер проверяет сохранённые поля черновика.
            await updateRecruitmentRequest(id, draftPayloadFromForm(withImmediateStart(form)));
            draftSaved = true;
            await publishRecruitmentDraft(id);
            clearRequestDraft(requestDraftKey(id));
            setDraftNotice('');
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
            setError(err.message || 'Не удалось опубликовать черновик');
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
            setDraftNotice('');
            setNotice('Заявка закрыта. Уже принятые отклики остаются.');
            await load();
            logDebug109(() => ({
                scenario: 'request.manage',
                stage: 'request.close.result',
                ok: true,
                ids: { requestId: id },
            }));
        } catch (err) {
            setError(err.message || 'Не удалось закрыть заявку');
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

    async function handleArchive() {
        stopAutosave();
        setSaving(true);
        setNotice('');
        setError('');
        try {
            await archiveRecruitmentRequest(id);
            clearRequestDraft(requestDraftKey(id));
            setDraftNotice('');
            setNotice('Заявка в архиве');
            await load();
            logDebug109(() => ({
                scenario: 'request.manage',
                stage: 'request.archive.result',
                ok: true,
                ids: { requestId: id },
            }));
        } catch (err) {
            setError(err.message || 'Не удалось отправить в архив');
            logDebug109(() => ({
                scenario: 'request.manage',
                stage: 'request.archive.result',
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
                setError(err.message || 'Не удалось откликнуться');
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

    async function handleDecision(response, accept) {
        if (!canManage || !open || response?.status !== 'PENDING' || (accept && !hasPlaces)) return;
        setBusyId(response.id);
        setNotice('');
        setError('');
        logDebug109(() => ({
            scenario: 'response.decision',
            stage: accept ? 'response.accept.request' : 'response.reject.request',
            ok: true,
            ids: { requestId: id, responseId: response?.id },
            flags: { loading: true, decision: accept ? 'accept' : 'reject' },
        }));
        try {
            if (accept) {
                await acceptRecruitmentResponse(id, response.id);
            } else {
                await rejectRecruitmentResponse(id, response.id);
            }
            setNotice(accept ? 'Отклик принят' : 'Отклик отклонён');
            await load();
            logDebug109(() => ({
                scenario: 'response.decision',
                stage: accept ? 'response.accept.result' : 'response.reject.result',
                ok: true,
                ids: { requestId: id, responseId: response?.id },
                flags: { loading: false },
            }));
        } catch (err) {
            setError(err.message || 'Не удалось обновить отклик');
            logDebug109(() => ({
                scenario: 'response.decision',
                stage: accept ? 'response.accept.result' : 'response.reject.result',
                ok: false,
                errorType: errorTypeOf(err),
                ids: { requestId: id, responseId: response?.id },
                flags: { loading: false },
            }));
        } finally {
            setBusyId(null);
        }
    }

    return (
        <div className="catalog">
            <Header />
            <main className="catalog__main">
                <p><Link className="catalog__back" to="/recruitment-requests">К заявкам</Link></p>

                {error ? <p className="catalog__error" role="alert">{error}</p> : null}
                {error ? (
                    <div className="catalog__empty">
                        <button type="button" className="catalog__btn catalog__btn--ghost" onClick={load}>Повторить</button>
                    </div>
                ) : null}
                {notice ? <p className="catalog__ok" role="status">{notice}</p> : null}
                {draftNotice ? <p className="catalog__ok" role="status">{draftNotice}</p> : null}
                {loading ? <p className="catalog__note" role="status">Загрузка заявки…</p> : null}

                {request ? (
                    <article className="catalog__article">
                        <header className="catalog__head">
                            <div className="catalog__headText">
                                <p className="catalog__eyebrow">{labelOf(REQUEST_STATUS, request.status)}</p>
                                <h1 className="catalog__title">{request.companyName || 'Заявка'}</h1>
                                <p className="catalog__lead">
                                    Нужно {needed} · принято {accepted} · формат: {labelOf(COOPERATION_FORMAT, request.cooperationFormat)}
                                </p>
                            </div>
                            {canManage && !archived ? (
                                <div className="catalog__actions">
                                    {draft ? (
                                        <button
                                            type="button"
                                            className="catalog__btn"
                                            disabled={saving}
                                            onClick={handlePublish}
                                        >
                                            Опубликовать
                                        </button>
                                    ) : null}
                                    {open ? (
                                        <button
                                            type="button"
                                            className="catalog__btn catalog__btn--ghost"
                                            disabled={saving}
                                            onClick={handleClose}
                                        >
                                            Закрыть
                                        </button>
                                    ) : null}
                                    {!draft && (open || request.status === 'CLOSED') ? (
                                        <button
                                            type="button"
                                            className="catalog__btn catalog__btn--quiet"
                                            disabled={saving}
                                            onClick={handleArchive}
                                        >
                                            В архив
                                        </button>
                                    ) : null}
                                </div>
                            ) : null}
                        </header>

                        <section className="catalog__block">
                            <h2 className="catalog__blockTitle">Условия и требования</h2>
                            <dl className="catalog__facts">
                                <div className="catalog__fact">
                                    <dt className="catalog__factLabel">Формат сотрудничества</dt>
                                    <dd className="catalog__factValue">{labelOf(COOPERATION_FORMAT, request.cooperationFormat)}</dd>
                                </div>
                                <div className="catalog__fact">
                                    <dt className="catalog__factLabel">Нужно студентов</dt>
                                    <dd className="catalog__factValue">{needed || '—'}</dd>
                                </div>
                                <div className="catalog__fact">
                                    <dt className="catalog__factLabel">Принято откликов</dt>
                                    <dd className="catalog__factValue">{accepted}</dd>
                                </div>
                                <div className="catalog__fact">
                                    <dt className="catalog__factLabel">Готовы запросить студентов</dt>
                                    <dd className="catalog__factValue">{readyLabel(request.readyToRequestStudents)}</dd>
                                </div>
                                <div className="catalog__fact">
                                    <dt className="catalog__factLabel">Публикация</dt>
                                    <dd className="catalog__factValue">
                                        {formatWhen(request.publishedFrom)} — {formatWhen(request.publishedTo)}
                                    </dd>
                                </div>
                                <div className="catalog__fact">
                                    <dt className="catalog__factLabel">Города</dt>
                                    <dd className="catalog__factValue">{namesById(request.cityIds, cities)}</dd>
                                </div>
                                <div className="catalog__fact">
                                    <dt className="catalog__factLabel">Специальности</dt>
                                    <dd className="catalog__factValue">{namesById(request.specialityIds, specialities)}</dd>
                                </div>
                                <div className="catalog__fact">
                                    <dt className="catalog__factLabel">Навыки</dt>
                                    <dd className="catalog__factValue">{namesById(request.skillIds, skills)}</dd>
                                </div>
                                <div className="catalog__fact">
                                    <dt className="catalog__factLabel">Оплата</dt>
                                    <dd className="catalog__factValue">
                                        {request.paid === true ? 'Оплачивается' : 'Не оплачивается'}
                                    </dd>
                                </div>
                                <div className="catalog__fact">
                                    <dt className="catalog__factLabel">Зарплата</dt>
                                    <dd className="catalog__factValue">
                                        {request.paid === true && request.salary != null
                                            ? `${request.salary} ₽`
                                            : '—'}
                                    </dd>
                                </div>
                                <div className="catalog__fact">
                                    <dt className="catalog__factLabel">Оформление</dt>
                                    <dd className="catalog__factValue">{labelOf(PAPERWORK, request.paperwork)}</dd>
                                </div>
                                <div className="catalog__fact">
                                    <dt className="catalog__factLabel">Занятость</dt>
                                    <dd className="catalog__factValue">{labelOf(ENGAGEMENT, request.engagement)}</dd>
                                </div>
                                <div className="catalog__fact">
                                    <dt className="catalog__factLabel">Нагрузка в неделю</dt>
                                    <dd className="catalog__factValue">{labelOf(WEEKLY_LOAD, request.weeklyLoad)}</dd>
                                </div>
                            </dl>
                        </section>

                        <section className="catalog__block">
                            <h2 className="catalog__blockTitle">Задачи</h2>
                            <p className="catalog__blockText">{request.tasks || '—'}</p>
                        </section>
                        <section className="catalog__block">
                            <h2 className="catalog__blockTitle">Требования к квалификации</h2>
                            <p className="catalog__blockText">{request.qualificationRequirements || '—'}</p>
                        </section>
                        <section className="catalog__block">
                            <h2 className="catalog__blockTitle">Условия работы</h2>
                            <p className="catalog__blockText">{request.workConditions || '—'}</p>
                        </section>
                        {request.scheduleNote ? (
                            <section className="catalog__block">
                                <h2 className="catalog__blockTitle">Сроки работы</h2>
                                <p className="catalog__blockText">{request.scheduleNote}</p>
                            </section>
                        ) : null}
                        {request.extraInfo ? (
                            <section className="catalog__block">
                                <h2 className="catalog__blockTitle">Прочая информация</h2>
                                <p className="catalog__blockText">{request.extraInfo}</p>
                            </section>
                        ) : null}

                        {isStudent ? (
                            <section className="catalog__block">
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

                        {canManage && !archived && form ? (
                            <section className="catalog__block">
                                <h2 className="catalog__blockTitle">
                                    {draft ? 'Черновик — можно сохранить неполным' : 'Редактирование'}
                                </h2>
                                <form onSubmit={handleSave}>
                                    <RecruitmentRequestForm
                                        form={form}
                                        onChange={setForm}
                                        specialities={specialities}
                                        cities={cities}
                                        skills={skills}
                                        disabled={saving}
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

                        {canManage ? (
                            <section className="catalog__block">
                                <h2 className="catalog__blockTitle">Отклики · принято {accepted} из {needed || '—'}</h2>
                                {!open ? <p className="catalog__note">Заявка закрыта — новые решения недоступны.</p> : null}
                                {hasPlaces ? null : <p className="catalog__note">Все места заняты.</p>}
                                {responsesError ? <p className="catalog__error" role="alert">{responsesError}</p> : null}
                                {responses.length === 0 && !responsesError ? (
                                    <p className="catalog__meta">Откликов нет.</p>
                                ) : (
                                    <ul className="catalog__responses">
                                        {responses.map((row) => {
                                            const name = [row?.firstName, row?.lastName]
                                                .filter(Boolean)
                                                .join(' ')
                                                .trim() || 'Студент';
                                            const pending = row?.status === 'PENDING';
                                            const acceptDisabled = busyId === row?.id || !open || !pending || !hasPlaces;
                                            const rejectDisabled = busyId === row?.id || !open || !pending;
                                            return (
                                                <li key={row?.id || name} className="catalog__response">
                                                    <div>
                                                        {row?.studentId ? (
                                                            <Link
                                                                className="catalog__responseName"
                                                                to={`/profile/${encodeURIComponent(String(row.studentId))}`}
                                                            >
                                                                {name}
                                                            </Link>
                                                        ) : (
                                                            <p className="catalog__personName">{name}</p>
                                                        )}
                                                        <p className="catalog__meta">{row?.speciality || '—'}</p>
                                                    </div>
                                                    <span className={`catalog__status catalog__status--${row?.status || 'PENDING'}`}>
                                                        {labelOf(RESPONSE_STATUS, row?.status)}
                                                    </span>
                                                    <div className="catalog__actions">
                                                        <button
                                                            type="button"
                                                            className="catalog__btn"
                                                            disabled={acceptDisabled}
                                                            title={!hasPlaces ? 'Все места заняты' : undefined}
                                                            onClick={() => handleDecision(row, true)}
                                                        >
                                                            Принять
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="catalog__btn catalog__btn--quiet"
                                                            disabled={rejectDisabled}
                                                            onClick={() => handleDecision(row, false)}
                                                        >
                                                            Отказать
                                                        </button>
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </section>
                        ) : null}
                    </article>
                ) : null}
            </main>
        </div>
    );
};

export default RecruitmentRequestPage;
