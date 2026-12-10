import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Header from '../components/header/Header.jsx';
import RecruitmentRequestForm from '../components/recruitment/RecruitmentRequestForm.jsx';
import { BackArrowIcon } from '../components/recruitment/requests/icons.jsx';
import { getStoredRole } from '../services/authApi.js';
import { getAllSkills, getAllSpecialities } from '../services/studentApi.js';
import {
    createRecruitmentRequest,
    listCatalogCities,
} from '../services/recruitmentApi.js';
import {
    emptyRequestForm,
    payloadFromForm,
} from '../utils/recruitmentForm.js';
import {
    clearRequestDraft,
    NEW_REQUEST_DRAFT_KEY,
    readRequestDraft,
    writeRequestDraft,
} from '../utils/recruitmentDraft.js';
import { userFacingError } from '../utils/userFacingError.js';
import '../pages/requestsPage.css';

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
    const [draftNotice, setDraftNotice] = useState(
        initialDraft?.form ? 'Черновик восстановлен' : '',
    );

    const autosaveTimerRef = useRef(null);
    const autosaveStoppedRef = useRef(false);
    const firstAutosaveRef = useRef(true);
    const inFlightRef = useRef(null);
    const persistDraftRef = useRef(null);

    useEffect(() => {
        if (!isRecruiter) return undefined;
        let cancelled = false;

        Promise.allSettled([
            getAllSpecialities(),
            listCatalogCities(),
            getAllSkills(),
        ]).then(([specialityResult, cityResult, skillResult]) => {
            if (cancelled) return;
            setSpecialities(specialityResult.status === 'fulfilled' ? specialityResult.value || [] : []);
            setCities(cityResult.status === 'fulfilled' ? cityResult.value || [] : []);
            setSkills(skillResult.status === 'fulfilled' ? skillResult.value || [] : []);
            setDictionaryWarning(
                [specialityResult, cityResult, skillResult].some((item) => item.status === 'rejected')
                    ? 'Справочники специальностей, городов и навыков временно недоступны — часть полей формы может быть пустой.'
                    : '',
            );
            setDictionariesLoading(false);
        });

        return () => {
            cancelled = true;
        };
    }, [isRecruiter]);

    /** Черновик новой заявки до явного создания хранится только локально. */
    async function persistDraft(sourceForm) {
        writeRequestDraft(NEW_REQUEST_DRAFT_KEY, sourceForm, null);
        setDraftNotice('Черновик сохранён');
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

    if (!isRecruiter) {
        return <Navigate to="/recruitment-requests" replace />;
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
        try {
            await waitForAutosave();
            await persistDraft(form);
            autosaveStoppedRef.current = false;
        } finally {
            setSaving(false);
        }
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

                <form onSubmit={handleCreate}>
                    <RecruitmentRequestForm
                        form={form}
                        onChange={setForm}
                        specialities={specialities}
                        cities={cities}
                        skills={skills}
                        disabled={saving}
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
