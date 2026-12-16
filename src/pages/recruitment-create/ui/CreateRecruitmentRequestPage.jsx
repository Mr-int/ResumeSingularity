import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Header } from '../../../widgets/app-header/index.js';
import { RecruitmentRequestForm } from '../../../features/recruitment-save-draft/index.js';
import { BackArrowIcon } from '../../../widgets/recruitment-board/index.js';
import { getStoredRole } from '../../../entities/session/index.js';
import { getRecruiterMe } from '../../../entities/recruiter/index.js';
import { getAllSkills, getAllSpecialities } from '../../../entities/student/index.js';
import { createRecruitmentDraft, createRecruitmentRequest, listCatalogCities, validateRequestForm } from '../../../entities/recruitment-request/index.js';
import { draftPayloadFromForm, emptyRequestForm, payloadFromForm } from '../../../entities/recruitment-request/index.js';
import { clearRequestDraft, NEW_REQUEST_DRAFT_KEY, readRequestDraft, writeRequestDraft } from '../../../entities/recruitment-request/index.js';
import { userFacingError } from '../../../shared/lib/userFacingError.js';
import '../../../shared/styles/requestsPage.css';

const AUTOSAVE_DELAY_MS = 1200;

const CreateRecruitmentRequestPage = () => {
    const navigate = useNavigate();
    const role = getStoredRole();
    const isRecruiter = role === 'RECRUITER';

    const [initialDraft] = useState(() => readRequestDraft(NEW_REQUEST_DRAFT_KEY));
    const [form, setForm] = useState(() => (
        initialDraft?.form
            ? { ...emptyRequestForm(), ...initialDraft.form }
            : emptyRequestForm()
    ));
    const [specialities, setSpecialities] = useState([]);
    const [cities, setCities] = useState([]);
    const [skills, setSkills] = useState([]);
    const [dictionariesLoading, setDictionariesLoading] = useState(true);
    const [dictionaryWarning, setDictionaryWarning] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [companyHint, setCompanyHint] = useState('');
    const [draftNotice, setDraftNotice] = useState(
        initialDraft?.form ? 'Черновик восстановлен' : '',
    );
    const [validationErrors, setValidationErrors] = useState({});

    const autosaveTimerRef = useRef(null);
    const autosaveStoppedRef = useRef(false);
    const firstAutosaveRef = useRef(true);
    const inFlightRef = useRef(null);
    const persistDraftRef = useRef(null);
    const scrollToErrorRef = useRef(false);

    useEffect(() => {
        if (!isRecruiter) return undefined;
        let cancelled = false;

        Promise.allSettled([
            getAllSpecialities(),
            listCatalogCities(),
            getAllSkills(),
            getRecruiterMe(),
        ]).then(([specialityResult, cityResult, skillResult, profileResult]) => {
            if (cancelled) return;
            setSpecialities(specialityResult.status === 'fulfilled' ? specialityResult.value || [] : []);
            setCities(cityResult.status === 'fulfilled' ? cityResult.value || [] : []);
            setSkills(skillResult.status === 'fulfilled' ? skillResult.value || [] : []);
            setDictionaryWarning(
                [specialityResult, cityResult, skillResult].some((item) => item.status === 'rejected')
                    ? 'Справочники специальностей, городов и навыков временно недоступны — часть полей формы может быть пустой.'
                    : '',
            );

            // Компания работодателя — часть профиля, а не пользовательское название заявки.
            const companyName = String(
                profileResult.status === 'fulfilled' ? profileResult.value?.companyName || '' : '',
            ).trim();

            if (companyName) {
                setForm((current) => ({ ...current, companyName }));
                setCompanyHint('');
            } else if (profileResult.status === 'fulfilled') {
                setCompanyHint(
                    'В профиле работодателя не указано название компании. Добавьте его в настройках профиля.',
                );
            } else {
                setCompanyHint(
                    'Не удалось загрузить название компании из профиля. Заявка всё равно будет создана от имени компании в вашем профиле.',
                );
            }

            setDictionariesLoading(false);
        });

        return () => {
            cancelled = true;
        };
    }, [isRecruiter]);

    /**
     * Локальная страховка на время заполнения. Серверный черновик создаётся
     * отдельно по кнопке «В черновик».
     */
    async function persistDraft(sourceForm) {
        writeRequestDraft(NEW_REQUEST_DRAFT_KEY, sourceForm, null);
        setDraftNotice('Черновик сохранён локально');
        return { local: true };
    }

    persistDraftRef.current = persistDraft;

    useEffect(() => {
        if (!isRecruiter) return undefined;
        if (firstAutosaveRef.current) {
            firstAutosaveRef.current = false;
            return undefined;
        }
        if (autosaveStoppedRef.current) return undefined;

        // Форма уже восстановлена из localStorage — обновляем снимок на каждом изменении.
        writeRequestDraft(NEW_REQUEST_DRAFT_KEY, form, null);
        setDraftNotice('');

        if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = window.setTimeout(async () => {
            autosaveTimerRef.current = null;
            if (autosaveStoppedRef.current) return;
            if (inFlightRef.current) {
                try {
                    await inFlightRef.current;
                } catch {
                    // Предыдущая попытка уже записала локальный черновик.
                }
            }
            if (autosaveStoppedRef.current) return;
            const promise = persistDraftRef.current(form);
            inFlightRef.current = promise;
            promise.finally(() => {
                if (inFlightRef.current === promise) inFlightRef.current = null;
            });
        }, AUTOSAVE_DELAY_MS);

        return () => {
            if (autosaveTimerRef.current) {
                window.clearTimeout(autosaveTimerRef.current);
                autosaveTimerRef.current = null;
            }
        };
    }, [form, isRecruiter]);

    useEffect(() => {
        if (!isRecruiter) return undefined;
        if (!scrollToErrorRef.current) return undefined;
        scrollToErrorRef.current = false;
        const target = document.querySelector('.requestForm [aria-invalid="true"]');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return undefined;
    }, [validationErrors, isRecruiter]);

    if (!isRecruiter) {
        return <Navigate to="/recruitment-requests" replace />;
    }

    function handleFormChange(nextForm) {
        setValidationErrors((current) => {
            const keys = Object.keys(current);
            if (keys.length === 0) return current;
            const next = { ...current };
            let changed = false;
            keys.forEach((key) => {
                if (nextForm[key] !== form[key]) {
                    delete next[key];
                    changed = true;
                }
            });
            if (nextForm.publishMode !== form.publishMode) {
                if ('publishedFrom' in next) {
                    delete next.publishedFrom;
                    changed = true;
                }
                if ('publishedTo' in next) {
                    delete next.publishedTo;
                    changed = true;
                }
            } else {
                if (
                    nextForm.publishedFrom !== form.publishedFrom
                    && next.publishedTo === 'Начало публикации позже её конца'
                ) {
                    delete next.publishedTo;
                    changed = true;
                }
                if (
                    nextForm.publishedTo !== form.publishedTo
                    && next.publishedFrom === 'Начало публикации позже её конца'
                ) {
                    delete next.publishedFrom;
                    changed = true;
                }
            }
            if (nextForm.paid !== form.paid || nextForm.salary !== form.salary) {
                if ('salary' in next) {
                    delete next.salary;
                    changed = true;
                }
            }
            return changed ? next : current;
        });
        setForm(nextForm);
    }

    async function waitForAutosave() {
        if (inFlightRef.current) {
            try {
                await inFlightRef.current;
            } catch {
                // Ошибку автосохранения обработает основной сценарий.
            }
        }
    }

    async function handleCreate(event) {
        event.preventDefault();
        const nextErrors = validateRequestForm(form);
        setValidationErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) {
            scrollToErrorRef.current = true;
            setError('');
            setNotice('');
            return;
        }
        autosaveStoppedRef.current = true;
        if (autosaveTimerRef.current) {
            window.clearTimeout(autosaveTimerRef.current);
            autosaveTimerRef.current = null;
        }
        setError('');
        setNotice('');
        setDraftNotice('');
        setSaving(true);
        try {
            await waitForAutosave();
            const sourceForm = form;
            writeRequestDraft(NEW_REQUEST_DRAFT_KEY, sourceForm, null);

            const payload = payloadFromForm(sourceForm);
            await createRecruitmentRequest(payload);

            clearRequestDraft(NEW_REQUEST_DRAFT_KEY);
            navigate('/recruitment-requests', { state: { notice: 'Заявка создана' } });
        } catch (createError) {
            autosaveStoppedRef.current = false;
            console.error('[Recruitment] request creation failed', createError);
            setError(userFacingError(createError, 'Не удалось создать заявку'));
        } finally {
            setSaving(false);
        }
    }

    async function handleDraft() {
        autosaveStoppedRef.current = true;
        if (autosaveTimerRef.current) {
            window.clearTimeout(autosaveTimerRef.current);
            autosaveTimerRef.current = null;
        }
        setError('');
        setNotice('');
        setDraftNotice('');
        setSaving(true);
        let target = null;
        try {
            await waitForAutosave();
            const payload = draftPayloadFromForm(form);
            const savedDraft = await createRecruitmentDraft(payload);
            clearRequestDraft(NEW_REQUEST_DRAFT_KEY);

            const draftId = savedDraft?.id;
            target = draftId == null || draftId === ''
                ? {
                    path: '/recruitment-requests',
                    options: { state: { notice: 'Черновик сохранён' } },
                }
                : {
                    path: `/recruitment-requests/${encodeURIComponent(String(draftId))}`,
                    options: { replace: true, state: { notice: 'Черновик сохранён' } },
                };
        } catch (draftError) {
            // Локальная копия остаётся, чтобы данные не пропали при сетевой ошибке.
            autosaveStoppedRef.current = false;
            console.error('[Recruitment] draft creation failed', draftError);
            setError(userFacingError(draftError, 'Не удалось сохранить черновик'));
        } finally {
            setSaving(false);
        }
        if (target) navigate(target.path, target.options);
    }

    return (
        <div className="requestsPage">
            <Header />
            <main className="requestsPage__main">
                <Link className="requestsPage__back" to="/recruitment-requests">
                    <BackArrowIcon />
                    Вернуться к заявкам
                </Link>
                <h1 className="requestsPage__createTitle">Создать заявку</h1>

                {dictionaryWarning ? (
                    <p className="requestsPage__note">{dictionaryWarning}</p>
                ) : null}
                {dictionariesLoading ? (
                    <p className="requestsPage__note" role="status">Загрузка справочников…</p>
                ) : null}

                <form onSubmit={handleCreate} noValidate>
                    <RecruitmentRequestForm
                        form={form}
                        onChange={handleFormChange}
                        specialities={specialities}
                        cities={cities}
                        skills={skills}
                        disabled={saving}
                        companyReadOnly
                        companyHint={companyHint}
                        errors={validationErrors}
                        error={error}
                        notice={draftNotice || notice}
                        actions={(
                            <>
                                <button
                                    type="submit"
                                    className="requestForm__primaryAction"
                                    disabled={saving}
                                >
                                    {saving ? 'Сохранение…' : 'Создать заявку'}
                                </button>
                                <button
                                    type="button"
                                    className="requestForm__draftAction"
                                    disabled={saving}
                                    onClick={handleDraft}
                                >
                                    В черновик
                                </button>
                            </>
                        )}
                    />
                </form>
            </main>
        </div>
    );
};

export default CreateRecruitmentRequestPage;
