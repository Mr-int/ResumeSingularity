import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Header } from '../../../widgets/app-header/index.js';
import { RecruitmentRequestForm } from '../../../features/recruitment-save-draft/index.js';
import { getStoredRole } from '../../../entities/session/index.js';
import { getRecruiterMe } from '../../../entities/recruiter/index.js';
import { getStudentMe } from '../../../entities/student/index.js';
import { getAllSkills, getAllSpecialities } from '../../../entities/student/index.js';
import RecruitmentRequestDetail from './RecruitmentRequestDetail.jsx';
import { closeRecruitmentRequest, deleteRecruitmentRequest, getRecruitmentRequest, listCatalogCities, listRecruitmentResponses } from '../../../entities/recruitment-request/index.js';
import { publishRecruitmentRequest, saveRecruitmentRequest } from '../../../features/recruitment-publish/index.js';
import { sendRecruitmentResponse } from '../../../features/recruitment-respond/index.js';
import { decideRecruitmentResponse } from '../../../features/recruitment-decide-response/index.js';
import { draftPayloadFromForm, formFromRequest, payloadFromForm, validateRequestForm, validateRequestFormFields } from '../../../entities/recruitment-request/index.js';
import { belongsToCard as belongsToUser } from '../../../shared/lib/debug109/release109Logic.js';
import { errorTypeOf, logDebug109 } from '../../../shared/lib/debug109/debug109.js';
import { resolveOwnResponse } from '../../../shared/lib/debug109/release109Logic.js';
import { clearRequestDraft, readRequestDraft, requestDraftKey, writeRequestDraft } from '../../../entities/recruitment-request/index.js';
import { userFacingError } from '../../../shared/lib/userFacingError.js';
import { isRequestExpired, isRequestNotStarted } from '../../../entities/recruitment-request/index.js';
import ConfirmModal from '../../../shared/ui/confirm-modal/ConfirmModal.jsx';
import Toast from '../../../shared/ui/toast/Toast.jsx';
import '../../../shared/styles/catalog.css';
import '../../../shared/styles/requestsPage.css';
import '../../../shared/styles/recruitmentRequestDetail.css';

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
    const [deleting, setDeleting] = useState(false);
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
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

    function handleDelete() {
        if (!request?.id || deleting) return;
        setDeleteConfirmOpen(true);
    }

    async function confirmDelete() {
        if (!request?.id || deleting) return;
        const isDraft = String(request.status || '').toUpperCase() === 'DRAFT';

        stopAutosave();
        setDeleting(true);
        setNotice('');
        setError('');
        try {
            await deleteRecruitmentRequest(id);
            clearRequestDraft(requestDraftKey(id));
            logDebug109(() => ({
                scenario: 'request.manage',
                stage: 'request.delete.result',
                ok: true,
                ids: { requestId: id },
            }));
            navigate('/recruitment-requests', { replace: true });
        } catch (err) {
            setError(userFacingError(err, isDraft ? 'Не удалось удалить черновик' : 'Не удалось удалить заявку'));
            logDebug109(() => ({
                scenario: 'request.manage',
                stage: 'request.delete.result',
                ok: false,
                errorType: errorTypeOf(err),
                ids: { requestId: id },
            }));
        } finally {
            setDeleting(false);
            setDeleteConfirmOpen(false);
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
                <Toast key={notice} message={notice} onClose={() => setNotice('')} />
                {loading ? <p className="catalog__note" role="status">Загрузка заявки…</p> : null}

                {request ? (
                    <RecruitmentRequestDetail
                        request={request}
                        expired={expired}
                        effectiveStatus={effectiveStatus}
                        specialities={specialities}
                        cities={cities}
                        responses={responses}
                        responsesLoaded={responsesLoaded}
                        loading={loading}
                        canManage={canManage}
                        canEditRequest={canEditRequest}
                        canReviewResponses={canReviewResponses}
                        draft={draft}
                        open={open}
                        legacyArchived={legacyArchived}
                        saving={saving}
                        deleting={deleting}
                        busyResponseId={busyResponseId}
                        responseActionError={responseActionError}
                        isStudent={isStudent}
                        cardReady={cardReady}
                        cardId={cardId}
                        ownResponse={ownResponse}
                        needed={needed}
                        acceptedResponses={acceptedResponses}
                        onEdit={() => setEditing(true)}
                        onPublish={handlePublish}
                        onClose={handleClose}
                        onDelete={handleDelete}
                        onRespond={handleRespond}
                        onDecision={handleResponseDecision}
                        onRetry={load}
                    />
                ) : null}
            </main>
            )}
            <ConfirmModal
                open={deleteConfirmOpen}
                title={draft ? 'Удалить черновик?' : 'Удалить заявку?'}
                description={draft
                    ? 'Черновик будет удалён без возможности восстановления.'
                    : 'Заявка будет удалена. Это действие нельзя отменить.'}
                confirmLabel={draft ? 'Удалить черновик' : 'Удалить заявку'}
                busyLabel="Удаление…"
                busy={deleting}
                onCancel={() => {
                    if (!deleting) setDeleteConfirmOpen(false);
                }}
                onConfirm={confirmDelete}
            />
        </div>
    );
};

export default RecruitmentRequestPage;
