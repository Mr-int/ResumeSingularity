import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Header from '../components/header/Header.jsx';
import RecruitmentRequestForm from '../components/recruitment/RecruitmentRequestForm.jsx';
import { BackArrowIcon } from '../components/recruitment/requests/icons.jsx';
import { getStoredRole } from '../services/authApi.js';
import { getAllSkills, getAllSpecialities } from '../services/studentApi.js';
import {
    createRecruitmentDraft,
    createRecruitmentRequest,
    listCatalogCities,
} from '../services/recruitmentApi.js';
import {
    draftPayloadFromForm,
    emptyRequestForm,
    payloadFromForm,
} from '../utils/recruitmentForm.js';
import '../pages/requestsPage.css';

const CreateRecruitmentRequestPage = () => {
    const navigate = useNavigate();
    const role = getStoredRole();
    const isRecruiter = role === 'RECRUITER';

    const [form, setForm] = useState(emptyRequestForm);
    const [specialities, setSpecialities] = useState([]);
    const [cities, setCities] = useState([]);
    const [skills, setSkills] = useState([]);
    const [dictionariesLoading, setDictionariesLoading] = useState(true);
    const [dictionaryWarning, setDictionaryWarning] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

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

    if (!isRecruiter) {
        return <Navigate to="/recruitment-requests" replace />;
    }

    async function handleCreate(event) {
        event.preventDefault();
        setError('');
        setNotice('');
        setSaving(true);
        try {
            await createRecruitmentRequest(payloadFromForm(form));
            navigate('/recruitment-requests', { state: { notice: 'Заявка создана' } });
        } catch (createError) {
            setError(createError?.message || 'Не удалось создать заявку');
        } finally {
            setSaving(false);
        }
    }

    async function handleDraft() {
        setError('');
        setNotice('');
        setSaving(true);
        try {
            await createRecruitmentDraft(draftPayloadFromForm(form));
            navigate('/recruitment-requests', { state: { notice: 'Черновик сохранён' } });
        } catch (draftError) {
            setError(draftError?.message || 'Не удалось сохранить черновик');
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
                        notice={notice}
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
