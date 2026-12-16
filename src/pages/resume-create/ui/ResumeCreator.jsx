import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout, Grid, StepForm, CardPreview, StepperFooter, ResumeBioForm } from '../../../widgets/resume-creator/index.js';
import { Header } from '../../../widgets/app-header/index.js';
import { PhotoUploader } from '../../../features/student-photo/index.js';
import MemoBlock from '../../../shared/ui/memo-block/MemoBlock.jsx';
import { SkillsSelection, SkillsAside } from '../../../features/resume-step-skills/index.js';
import { ExperienceForm, ExperienceAside } from '../../../features/resume-step-experience/index.js';
import { EducationForm, EducationAside } from '../../../features/resume-step-education/index.js';
import { PortfolioLinksForm, PortfolioLinksAside } from '../../../features/resume-step-portfolio/index.js';
import { PhotoCropModal } from '../../../features/student-photo/index.js';
import { getImageUrl } from '../../../shared/api/imageUrl.js';
import { isAllowedProfileCity } from '../../../shared/config/campusCities.js';
import { filterCityNames } from '../../../shared/api/cities.js';
import { getStudentMe } from '../../../entities/student/index.js';
import { completeStudentRegistration, patchStudentMe, submitStudentForReview, uploadStudentPhoto } from '../../../entities/student/index.js';
import { fetchAuthMe } from '../../../entities/session/index.js';
import { resolveStudentOnboarding, STUDENT_STAGE } from '../../../entities/student/index.js';
import { formatMissingProfileFields, hasRegistrationBasics, isStudentRegistrationCompletedLocally, markStudentProfileSubmitted, markStudentRegistrationCompleted } from '../../../entities/student/index.js';
import { getAllSpecialities, getAllEducation, filterSkills, createExperience, updateExperience, deleteExperience, createInstitution, updateInstitution, deleteInstitution, createPortfolio, updatePortfolio, deletePortfolio, getAllCompanies, getExperienceDetailsByStudentId, getEducationDetailsByStudentId, getPortfolioByStudentId, resolveCompanyId, resolveEducationId } from '../../../entities/student/index.js';
import { resumeValidationContext, validatePartialSave, validateResumeStep, validateResumeThroughStep } from '../../../features/student-save-profile/index.js';
import { packExperienceAdditionalInfo } from '../../../shared/lib/experienceWebUrl.js';
import { buildPortfolioPayload, normalizePortfolioItem } from '../../../shared/lib/portfolio.js';
import { crumbleSkillChip, flySkillChip } from '../../../entities/student/index.js';
import { clearExperienceDraft, clearProfileDraft, clearResumeCreatorStep, loadExperienceDraft, loadProfileDraft, loadResumeCreatorStep, saveExperienceDraft, saveProfileDraft, saveResumeCreatorStep } from '../../../features/student-save-profile/index.js';

import { TOTAL_STEPS, PHOTO_EXAMPLES, MEMO_BY_STEP } from '../model/resumeCreatorConfig.js';
import { buildProfileAutosaveSnapshot as buildProfileAutosaveSnapshotModel, buildProfilePatchBody } from '../model/resumeCreatorProfile.js';
import { experiencesFromDetails, educationsFromDetails, mergeSkillsCatalog, portfoliosFromServer, profileFromMe } from '../lib/resumeCreatorMappings.js';
import {
    emptyPortfolioDraft,
    skillEntityId,
    toPersistableSkillIds,
    pickExperienceId,
    isPersistedExperienceId,
    pickInstitutionId,
    isPersistedInstitutionId,
    dataUrlToFile,
    toApiCourse,
} from '../lib/resumeCreatorUtils.js';

/**
 * Создание / дозаполнение резюме студента через API.
 * Маршрут: /resume/create (ProtectedRoute)
 */
const ResumeCreator = () => {
    const navigate = useNavigate();
    const [bootLoading, setBootLoading] = useState(true);
    const [bootError, setBootError] = useState('');
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState({ visible: false, text: '', error: false });
    const toastTimerRef = useRef(null);
    /** Нужен POST complete-registration (письмо), если basics ещё не были на карточке. */
    const needsCompleteRegistrationRef = useRef(false);
    const autosaveTimerRef = useRef(null);
    const autosaveInFlightRef = useRef(false);
    const autosaveReadyRef = useRef(false);
    const pendingDraftAutosaveRef = useRef(false);
    const lastPersistedSnapshotRef = useRef('');
    const profileAutosaveRef = useRef({});
    const flushProfileAutosaveRef = useRef(async () => false);

    const [step, setStep] = useState(1);
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [step]);

    /** Дальше этого шага по клику на прогресс нельзя — пока не пройдены обязательные шаги. */
    const [maxReachedStep, setMaxReachedStep] = useState(1);
    const [resumeComplete, setResumeComplete] = useState(false);
    const [studentId, setStudentId] = useState(null);
    /** Город с сервера при boot — старые профили вне кампусного списка не блокируем. */
    const [legacyCity, setLegacyCity] = useState('');
    const [cityNames, setCityNames] = useState(null);
    const [specialties, setSpecialties] = useState([]);
    const [skillsCatalog, setSkillsCatalog] = useState([]);
    const [educationsCatalog, setEducationsCatalog] = useState([]);
    const [companiesCatalog, setCompaniesCatalog] = useState([]);

    const [photoPreview, setPhotoPreview] = useState(null);
    const [photoName, setPhotoName] = useState('');
    const [cropSrc, setCropSrc] = useState(null);
    const pendingPhotoNameRef = useRef('');
    const cropDraftUrlRef = useRef(null);
    const [bio, setBio] = useState('');
    const [hhLink, setHhLink] = useState('');
    const [portfolios, setPortfolios] = useState([]);
    const [portfolioDraft, setPortfolioDraft] = useState(emptyPortfolioDraft);
    const [editingPortfolioId, setEditingPortfolioId] = useState(null);
    const [selectedSkills, setSelectedSkills] = useState([]);
    const [experienceDraft, setExperienceDraft] = useState({});
    const [educationDraft, setEducationDraft] = useState({});
    const [experiences, setExperiences] = useState([]);
    const [editingExperienceId, setEditingExperienceId] = useState(null);
    const [educations, setEducations] = useState([]);
    const [editingEducationId, setEditingEducationId] = useState(null);

    const [profile, setProfile] = useState({
        firstName: '',
        lastName: '',
        city: '',
        birthDate: '',
        course: '',
        gender: '',
        specialityId: null,
        busyness: 'FREE',
    });

    const specialtyName = useMemo(() => {
        const found = specialties.find((item) => String(item.id) === String(profile.specialityId));
        return found?.name || 'Специализация';
    }, [profile.specialityId, specialties]);

    const validationCtx = useMemo(
        () => resumeValidationContext({
            profile,
            bio,
            hhLink,
            selectedSkills,
            photoPreview,
            educationsAdded: educations,
            legacyCity,
            cityNames,
        }),
        [
            profile, bio, hhLink,
            selectedSkills, photoPreview, educations, legacyCity, cityNames,
        ],
    );

    /**
     * Уже посещённые шаги + следующий, если все обязательные до него заполнены.
     * Нельзя перепрыгнуть незаполненные обязательные шаги.
     */
    const maxReachableStep = useMemo(() => {
        let max = Math.max(1, maxReachedStep, step);
        for (let candidate = max + 1; candidate <= TOTAL_STEPS; candidate += 1) {
            if (candidate <= 1) {
                max = candidate;
                continue;
            }
            const prevOk = validateResumeThroughStep(candidate - 1, validationCtx).valid;
            if (!prevOk) break;
            max = candidate;
        }
        return Math.min(TOTAL_STEPS, max);
    }, [maxReachedStep, step, validationCtx]);

    const updateProfile = (field, value) => {
        setProfile((prev) => {
            const next = { ...prev, [field]: value };
            // Сразу в ref — иначе flush до re-render уйдёт со старым городом.
            profileAutosaveRef.current = {
                ...profileAutosaveRef.current,
                profile: next,
            };
            return next;
        });
    };

    const showToast = (text, { error = false } = {}) => {
        setToast({ visible: true, text, error });
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => {
            setToast({ visible: false, text: '', error: false });
        }, 2800);
    };

    useEffect(() => () => {
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    }, []);

    useEffect(() => {
        let cancelled = false;

        const boot = async () => {
            setBootLoading(true);
            setBootError('');
            try {
                try {
                    const gate = await resolveStudentOnboarding();
                    if (cancelled) return;
                    if (gate.stage === STUDENT_STAGE.CONFIRM_EMAIL && gate.path) {
                        navigate(gate.path, { replace: true });
                        return;
                    }
                    needsCompleteRegistrationRef.current = gate.stage === STUDENT_STAGE.COMPLETE_REGISTRATION
                        || (
                            gate.authMe?.id
                            && !isStudentRegistrationCompletedLocally(gate.authMe.id)
                            && !hasRegistrationBasics(gate.studentMe)
                        );
                } catch {
                    /* не-студент или сеть — продолжаем обычный boot */
                }

                const me = await getStudentMe();
                const [specs, skillsPage, edus, educationDetails, experienceDetails, companies, portfolio] = await Promise.all([
                    getAllSpecialities(),
                    filterSkills({}, { page: 0, size: 500 }),
                    getAllEducation(),
                    getEducationDetailsByStudentId(me.id),
                    getExperienceDetailsByStudentId(me.id),
                    getAllCompanies(),
                    getPortfolioByStudentId(me.id),
                ]);
                if (cancelled) return;

                setStudentId(me.id);
                setPortfolios(portfoliosFromServer(portfolio));
                setSpecialties(Array.isArray(specs) ? specs : []);
                setCompaniesCatalog(Array.isArray(companies) ? companies : []);
                const apiSkills = Array.isArray(skillsPage?.data)
                    ? skillsPage.data
                    : (Array.isArray(skillsPage) ? skillsPage : []);
                const meSkills = Array.isArray(me.skills) ? me.skills : [];
                setSkillsCatalog(mergeSkillsCatalog(apiSkills, meSkills));
                setEducationsCatalog(Array.isArray(edus) ? edus : []);

                setEducations(educationsFromDetails(educationDetails));
                setExperiences(experiencesFromDetails(experienceDetails));
                const restoredExperienceDraft = loadExperienceDraft(me.id);
                if (restoredExperienceDraft) {
                    setExperienceDraft(restoredExperienceDraft);
                    const draftEditId = pickExperienceId(restoredExperienceDraft);
                    if (isPersistedExperienceId(draftEditId)) {
                        setEditingExperienceId(draftEditId);
                    }
                }
                setLegacyCity((me.city || '').trim());
                const fromServerProfile = profileFromMe(me);
                const fromServerSkills = meSkills
                    .map((item) => skillEntityId(item))
                    .filter((id) => id != null);
                const profileDraft = loadProfileDraft(me.id);
                const draftProfile = profileDraft?.profile && typeof profileDraft.profile === 'object'
                    ? profileDraft.profile
                    : null;
                if (profileDraft) {
                    pendingDraftAutosaveRef.current = true;
                }
                setProfile(draftProfile ? { ...fromServerProfile, ...draftProfile } : fromServerProfile);
                setBio(
                    profileDraft && typeof profileDraft.bio === 'string'
                        ? profileDraft.bio
                        : (me.bio || ''),
                );
                setHhLink(
                    profileDraft && typeof profileDraft.hhLink === 'string'
                        ? profileDraft.hhLink
                        : (me.hhLink || ''),
                );
                setSelectedSkills(
                    Array.isArray(profileDraft?.selectedSkills) && profileDraft.selectedSkills.length > 0
                        ? profileDraft.selectedSkills
                        : fromServerSkills,
                );
                if (me.imagePath) {
                    setPhotoPreview(getImageUrl(me.imagePath));
                    setPhotoName('avatar.jpeg');
                }

                const savedStep = loadResumeCreatorStep(me.id);
                if (savedStep) {
                    setMaxReachedStep(savedStep);
                }
            } catch (err) {
                if (cancelled) return;
                const status = err?.status;
                if (status === 404 || status === 403) {
                    setBootError('Карточка студента не найдена. Войдите как студент или завершите регистрацию.');
                } else {
                    setBootError(err?.message || 'Не удалось загрузить данные резюме');
                }
            } finally {
                if (!cancelled) setBootLoading(false);
            }
        };

        boot();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;
        filterCityNames()
            .then((names) => {
                if (!cancelled) setCityNames(names);
            })
            .catch(() => {
                if (!cancelled) setCityNames([]);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const buildPatchBody = (source) => buildProfilePatchBody({
        source,
        profile,
        bio,
        legacyCity,
        cityNames,
    });

    const applyMeToProfile = (me, { keepLocalSkills = false } = {}) => {
        if (!me) return;
        if (me.city?.trim()) setLegacyCity(me.city.trim());
        setProfile((prev) => ({
            ...prev,
            firstName: me.firstName ?? prev.firstName,
            lastName: me.lastName ?? prev.lastName,
            city: me.city ?? prev.city,
            birthDate: me.birthDate ?? prev.birthDate,
            course: me.course === 'NEW' ? 'FIFTH' : (me.course ?? prev.course),
            gender: me.gender ?? prev.gender,
            specialityId: me.specialityId ?? me.speciality?.id ?? prev.specialityId,
            busyness: me.busyness ?? prev.busyness,
        }));
        if (me.bio != null) setBio(me.bio);
        if (me.hhLink != null) setHhLink(me.hhLink);
        if (Array.isArray(me.skills)) {
            const fromServer = me.skills
                .map((item) => skillEntityId(item))
                .filter((id) => id != null);
            // Если PATCH не принял skillsIds, не затираем локальный выбор пустым ответом
            if (fromServer.length > 0 || !keepLocalSkills) {
                setSelectedSkills(fromServer);
            }
            if (fromServer.length > 0) {
                setSkillsCatalog((prev) => {
                    const byId = new Map(prev.map((s) => [String(skillEntityId(s)), s]));
                    me.skills.forEach((skill) => {
                        const id = skillEntityId(skill);
                        if (id != null && !byId.has(String(id))) byId.set(String(id), skill);
                    });
                    return [...byId.values()];
                });
            }
        }
    };

    const persistProfile = async ({ syncSkills = false, applyResponse = true } = {}) => {
        // Всегда актуальные поля из ref (важно для автосейва города до re-render).
        const ctx = profileAutosaveRef.current;
        const body = buildPatchBody(ctx);
        const sentCity = body.city;
        const skillsNow = ctx.selectedSkills || selectedSkills;
        const sentSkillIds = toPersistableSkillIds(skillsNow);
        // На шаге навыков всегда шлём ids (в т.ч. пустой). На других — только если есть что сохранить.
        if (syncSkills || sentSkillIds.length > 0) {
            body.skillsIds = sentSkillIds;
            // совместимость с DTO, где поле называется skillIds
            body.skillIds = sentSkillIds;
        }
        if (syncSkills && skillsNow.length > 0 && sentSkillIds.length === 0) {
            throw new Error('Выбранные навыки нельзя сохранить — обновите страницу и выберите навыки из каталога');
        }
        await patchStudentMe(body);
        const me = await getStudentMe();
        const serverSkillIds = toPersistableSkillIds(
            Array.isArray(me.skills) ? me.skills.map((item) => skillEntityId(item)) : [],
        );
        const skillsMismatch = Boolean(body.skillsIds)
            && sentSkillIds.length > 0
            && !sentSkillIds.every((id) => serverSkillIds.includes(id));
        // Автосейв не должен затирать поля, которые пользователь успел изменить во время PATCH.
        if (applyResponse) {
            applyMeToProfile(me, { keepLocalSkills: skillsMismatch });
        } else if (me.city?.trim()) {
            setLegacyCity(me.city.trim());
        }
        return {
            cityMismatch: Boolean(sentCity && me.city !== sentCity),
            actualCity: me.city,
            skillsMismatch,
            sentCity: sentCity || null,
        };
    };

    const buildProfileAutosaveSnapshot = (data = profileAutosaveRef.current) => buildProfileAutosaveSnapshotModel(data);

    const scheduleProfileAutosave = (delayMs = 400) => {
        if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = window.setTimeout(() => {
            flushProfileAutosaveRef.current?.();
        }, delayMs);
    };

    const flushProfileAutosave = async ({ forceSkills = false } = {}) => {
        const ctx = profileAutosaveRef.current;
        const {
            studentId: sid,
            bootLoading: booting,
            saving: isSaving,
            step: currentStep,
            profile: currentProfile,
            bio: currentBio,
            hhLink: currentHh,
            selectedSkills: currentSkills,
            legacyCity: currentLegacyCity,
            cityNames: currentCityNames,
            persistProfile: persistFn,
        } = ctx;

        if (!sid || booting || typeof persistFn !== 'function') {
            return false;
        }

        // Пока идёт ручной Save/Next или другой autosave — не теряем изменения, дожимаем следом.
        if (isSaving || autosaveInFlightRef.current) {
            scheduleProfileAutosave(500);
            return false;
        }

        const check = validatePartialSave({
            profile: currentProfile,
            bio: currentBio,
            legacyCity: currentLegacyCity,
            cityNames: currentCityNames,
        });
        if (!check.valid) return false;

        const snapshot = buildProfileAutosaveSnapshot({
            profile: currentProfile,
            bio: currentBio,
            hhLink: currentHh,
            selectedSkills: currentSkills,
        });
        if (snapshot === lastPersistedSnapshotRef.current) return false;

        // Черновик всегда до PATCH — даже если запрос оборвётся.
        saveProfileDraft(sid, {
            profile: currentProfile,
            bio: currentBio,
            hhLink: currentHh,
            selectedSkills: currentSkills,
        });

        autosaveInFlightRef.current = true;
        try {
            const wantedCity = currentProfile?.city?.trim() || '';
            if (wantedCity && !Array.isArray(currentCityNames)) {
                scheduleProfileAutosave(400);
                return false;
            }
            const result = await persistFn({
                syncSkills: forceSkills || currentStep === 5,
                applyResponse: false,
            });
            if (result?.cityMismatch || result?.skillsMismatch) {
                scheduleProfileAutosave(800);
                return false;
            }
            // Город выбран, но в PATCH не ушёл — не помечаем как сохранённый.
            if (wantedCity && isAllowedProfileCity(wantedCity, currentLegacyCity, currentCityNames) && !result?.sentCity) {
                scheduleProfileAutosave(800);
                return false;
            }
            lastPersistedSnapshotRef.current = snapshot;
            const latest = buildProfileAutosaveSnapshot(profileAutosaveRef.current);
            if (latest === snapshot) {
                clearProfileDraft(sid);
            } else {
                // Пользователь успел изменить поля во время PATCH — дожать ещё раз.
                scheduleProfileAutosave(300);
            }
            saveResumeCreatorStep(sid, currentStep);
            return true;
        } catch (err) {
            console.warn('[ResumeCreator] autosave failed', err?.message || err);
            scheduleProfileAutosave(1200);
            return false;
        } finally {
            autosaveInFlightRef.current = false;
        }
    };

    profileAutosaveRef.current = {
        studentId,
        bootLoading,
        saving,
        step,
        profile,
        bio,
        hhLink,
        selectedSkills,
        legacyCity,
        cityNames,
        persistProfile,
    };
    flushProfileAutosaveRef.current = flushProfileAutosave;

    const markProfilePersisted = () => {
        lastPersistedSnapshotRef.current = buildProfileAutosaveSnapshot({
            profile,
            bio,
            hhLink,
            selectedSkills,
        });
        clearProfileDraft(studentId);
    };

    useEffect(() => {
        if (bootLoading || !studentId) return undefined;

        // Держим ref в синхроне с state (bio/skills тоже).
        profileAutosaveRef.current = {
            ...profileAutosaveRef.current,
            studentId,
            bootLoading,
            saving,
            step,
            profile,
            bio,
            hhLink,
            selectedSkills,
            legacyCity,
            cityNames,
        };

        const snapshot = buildProfileAutosaveSnapshot({
            profile,
            bio,
            hhLink,
            selectedSkills,
        });

        if (!autosaveReadyRef.current) {
            autosaveReadyRef.current = true;
            if (pendingDraftAutosaveRef.current) {
                pendingDraftAutosaveRef.current = false;
                // Черновик уже в state — не считаем его «сохранённым на сервере».
                lastPersistedSnapshotRef.current = '';
                saveProfileDraft(studentId, { profile, bio, hhLink, selectedSkills });
                scheduleProfileAutosave(0);
            } else {
                lastPersistedSnapshotRef.current = snapshot;
            }
            return undefined;
        }

        if (snapshot === lastPersistedSnapshotRef.current) {
            clearProfileDraft(studentId);
            return undefined;
        }

        saveProfileDraft(studentId, { profile, bio, hhLink, selectedSkills });
        scheduleProfileAutosave(400);

        return () => {
            if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
        };
    }, [bootLoading, studentId, profile, bio, hhLink, selectedSkills, step, legacyCity, cityNames, saving]);

    useEffect(() => {
        const flush = () => {
            flushProfileAutosaveRef.current?.();
        };
        const onVisibility = () => {
            if (document.visibilityState === 'hidden') flush();
        };
        window.addEventListener('pagehide', flush);
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            flush();
            window.removeEventListener('pagehide', flush);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, []);

    const refreshPortfolios = async () => {
        if (!studentId) return [];
        const list = await getPortfolioByStudentId(studentId);
        const normalized = (Array.isArray(list) ? list : [])
            .map(normalizePortfolioItem)
            .filter((item) => item.name || item.link || item.description);
        setPortfolios(normalized);
        return normalized;
    };

    const savePortfolioBody = async (body) => {
        const send = (payload) => (
            editingPortfolioId != null
                ? updatePortfolio(editingPortfolioId, payload)
                : createPortfolio(payload)
        );

        const trySend = async (payload) => {
            try {
                return await send(payload);
            } catch (err) {
                if (!(err?.status === 400 || err?.status === 422)) throw err;
                // Убираем опциональные алиасы, которые старый API может не принимать.
                const rest = { ...payload };
                delete rest.title;
                delete rest.url;
                delete rest.additionalInfo;
                delete rest.description;
                if (!rest.name && payload.title) rest.name = payload.title;
                if (!rest.link && payload.url) rest.link = payload.url;
                // Если без description тоже 400 — пробуем только обязательный минимум.
                try {
                    return await send(rest);
                } catch (err2) {
                    if (!(err2?.status === 400 || err2?.status === 422)) throw err2;
                    return send({
                        studentId: payload.studentId,
                        name: payload.name || payload.title,
                        link: payload.link || payload.url,
                    });
                }
            }
        };

        return trySend(body);
    };

    const commitPortfolioDraft = async ({ requireContent = false } = {}) => {
        const built = buildPortfolioPayload({
            ...portfolioDraft,
            studentId,
        });
        if (built.empty) {
            if (requireContent) {
                showToast('Введите название и ссылку', { error: true });
                return false;
            }
            return true;
        }
        if (built.error) {
            showToast(built.error, { error: true });
            return false;
        }

        const created = await savePortfolioBody(built.body);
        const createdId = created?.id ?? created?.portfolioId ?? editingPortfolioId;
        const localItem = {
            id: createdId ?? `local-${Date.now()}`,
            ...built.local,
        };

        // Сразу показываем то, что ввёл пользователь — даже если API name не вернул.
        setPortfolios((prev) => {
            if (editingPortfolioId != null) {
                return prev.map((item) => (
                    String(item.id) === String(editingPortfolioId)
                        ? { ...item, ...localItem, id: item.id }
                        : item
                ));
            }
            const withoutDup = prev.filter((item) => (
                String(item.link) !== String(localItem.link)
                || String(item.name) !== String(localItem.name)
            ));
            return [...withoutDup, localItem];
        });

        setPortfolioDraft(emptyPortfolioDraft());
        setEditingPortfolioId(null);

        const refreshed = await refreshPortfolios();
        // Если после refresh имя пропало — дозаписываем packed description и оставляем локальное имя в UI.
        const matched = refreshed.find((item) => (
            (createdId != null && String(item.id) === String(createdId))
            || String(item.link) === String(localItem.link)
        ));
        if (matched?.id != null && !matched.name) {
            await updatePortfolio(matched.id, {
                studentId,
                link: localItem.link,
                url: localItem.link,
                name: localItem.name,
                title: localItem.name,
                description: built.body.description,
                additionalInfo: built.body.description,
            }).catch(() => null);
            const again = await refreshPortfolios();
            const stillMissing = again.find((item) => String(item.id) === String(matched.id));
            if (stillMissing && !stillMissing.name) {
                setPortfolios((prev) => prev.map((item) => (
                    String(item.id) === String(matched.id)
                        ? { ...item, name: localItem.name, description: localItem.description, link: localItem.link }
                        : item
                )));
            }
        } else if (matched?.id != null) {
            // Подтягиваем серверный id, имя уже есть.
            setPortfolios((prev) => {
                const hasMatched = prev.some((item) => String(item.id) === String(matched.id));
                if (hasMatched) return prev;
                return prev.map((item) => (
                    String(item.link) === String(localItem.link)
                        ? { ...item, id: matched.id }
                        : item
                ));
            });
        }
        return true;
    };

    const handleSaveProgress = async () => {
        if (saving) return;
        const check = validatePartialSave(validationCtx);
        if (!check.valid) {
            showToast(check.message, { error: true });
            return;
        }
        if (autosaveTimerRef.current) {
            window.clearTimeout(autosaveTimerRef.current);
            autosaveTimerRef.current = null;
        }
        setSaving(true);
        try {
            const result = await persistProfile({ syncSkills: step === 5 });
            if (result?.cityMismatch) {
                showToast(
                    `Город не обновился (на сервере: ${result.actualCity || '—'}). Выберите город из списка.`,
                    { error: true },
                );
                return;
            }
            if (result?.skillsMismatch) {
                showToast('Навыки не сохранились на сервере. Попробуйте ещё раз.', { error: true });
                return;
            }
            markProfilePersisted();
            await flushExperienceDraftIfReady();
            saveResumeCreatorStep(studentId, step);
            showToast('Прогресс успешно сохранён');
        } catch (err) {
            showToast(err?.message || 'Не удалось сохранить прогресс', { error: true });
        } finally {
            setSaving(false);
        }
    };

    const handleNext = async () => {
        if (saving) return;
        const check = validateResumeStep(step, validationCtx);
        if (!check.valid) {
            showToast(check.message, { error: true });
            return;
        }

        if (autosaveTimerRef.current) {
            window.clearTimeout(autosaveTimerRef.current);
            autosaveTimerRef.current = null;
        }
        setSaving(true);
        try {
            if (step === 1 || step === 2 || step === 4 || step === 5) {
                const result = await persistProfile({ syncSkills: step === 5 });
                if (result?.cityMismatch) {
                    showToast(
                        `Город не обновился (на сервере: ${result.actualCity || '—'}). Выберите город из списка.`,
                        { error: true },
                    );
                    return;
                }
                if (result?.skillsMismatch && step === 5) {
                    showToast('Навыки не сохранились на сервере. Попробуйте ещё раз.', { error: true });
                    return;
                }
                markProfilePersisted();
                if (
                    step === 1
                    && needsCompleteRegistrationRef.current
                    && profile.birthDate
                    && profile.course
                    && isAllowedProfileCity(profile.city, legacyCity, cityNames)
                ) {
                    try {
                        await completeStudentRegistration({
                            birthDate: profile.birthDate,
                            course: toApiCourse(profile.course),
                            city: profile.city.trim(),
                        });
                        const me = await fetchAuthMe();
                        markStudentRegistrationCompleted(me?.id);
                        needsCompleteRegistrationRef.current = false;
                    } catch (regErr) {
                        showToast(regErr?.message || 'Не удалось завершить регистрацию', { error: true });
                        return;
                    }
                }
            }
            if (step === 6) {
                await flushExperienceDraftIfReady();
            }
            if (step >= TOTAL_STEPS) {
                const saved = await commitPortfolioDraft();
                if (!saved) return;
            }
            if (step >= TOTAL_STEPS) {
                const result = await persistProfile();
                if (result?.cityMismatch) {
                    showToast(
                        `Город не обновился (на сервере: ${result.actualCity || '—'}). Выберите город из списка.`,
                        { error: true },
                    );
                    return;
                }
                markProfilePersisted();

                let authMe = null;
                try {
                    authMe = await fetchAuthMe();
                } catch {
                    authMe = null;
                }
                const accountStatus = String(authMe?.accountStatus || '').toUpperCase();
                const canSubmit = accountStatus === 'PENDING_APPROVAL'
                    || accountStatus === 'REGISTRATION'
                    || accountStatus === 'IN_REVISION';

                if (canSubmit) {
                    // communication-readiness временно не блокируем — сразу submit-for-review
                    let submitted = false;
                    try {
                        await submitStudentForReview();
                        submitted = true;
                    } catch (submitErr) {
                        const body = submitErr?.responseBody;
                        if (submitErr?.status === 403 && body?.code === 'PROFILE_INCOMPLETE') {
                            const missing = formatMissingProfileFields(body.missingFields);
                            showToast(
                                missing
                                    ? `Резюме сохранено. Для модерации ещё нужно: ${missing}`
                                    : (body.message || 'Резюме сохранено. Дозаполните профиль для модерации'),
                                { error: true },
                            );
                        } else {
                            showToast(
                                submitErr?.message || 'Резюме сохранено, но отправить на проверку не удалось',
                                { error: true },
                            );
                        }
                    }

                    // После полного прохождения мастера — в ЛК; локальная метка, чтобы логин не вернул в мастер
                    markStudentProfileSubmitted(authMe?.id);
                    clearResumeCreatorStep(studentId);
                    clearExperienceDraft(studentId);
                    clearProfileDraft(studentId);
                    setResumeComplete(true);
                    if (submitted) {
                        showToast('Анкета отправлена на проверку');
                    }
                    navigate('/profile', { replace: true });
                    return;
                }

                clearResumeCreatorStep(studentId);
                clearExperienceDraft(studentId);
                clearProfileDraft(studentId);
                setResumeComplete(true);
                showToast('Резюме сохранено');
                navigate('/profile', { replace: true });
                return;
            }
            const nextStep = step + 1;
            saveResumeCreatorStep(studentId, nextStep);
            setMaxReachedStep((prev) => Math.max(prev, nextStep));
            setStep(nextStep);
        } catch (err) {
            showToast(err?.message || 'Не удалось сохранить шаг', { error: true });
        } finally {
            setSaving(false);
        }
    };

    const handleBack = async () => {
        if (autosaveTimerRef.current) {
            window.clearTimeout(autosaveTimerRef.current);
            autosaveTimerRef.current = null;
        }
        await flushProfileAutosaveRef.current?.();
        if (step <= 1) {
            navigate('/');
            return;
        }
        const prevStep = step - 1;
        saveResumeCreatorStep(studentId, prevStep);
        setStep(prevStep);
    };

    const handleStepSelect = async (targetStep) => {
        if (saving) return;
        if (targetStep < 1 || targetStep > TOTAL_STEPS) return;
        if (targetStep > maxReachableStep) {
            showToast('Сначала заполните предыдущие шаги', { error: true });
            return;
        }
        if (targetStep === step) return;
        if (autosaveTimerRef.current) {
            window.clearTimeout(autosaveTimerRef.current);
            autosaveTimerRef.current = null;
        }
        await flushProfileAutosaveRef.current?.();
        saveResumeCreatorStep(studentId, targetStep);
        setMaxReachedStep((prev) => Math.max(prev, targetStep));
        setStep(targetStep);
    };

    const clearCropDraft = () => {
        if (cropDraftUrlRef.current) {
            URL.revokeObjectURL(cropDraftUrlRef.current);
            cropDraftUrlRef.current = null;
        }
        setCropSrc(null);
    };

    const openCropModal = (src, { isObjectUrl = false } = {}) => {
        if (!src) return;
        if (cropDraftUrlRef.current) {
            URL.revokeObjectURL(cropDraftUrlRef.current);
            cropDraftUrlRef.current = null;
        }
        if (isObjectUrl) {
            cropDraftUrlRef.current = src;
        }
        setCropSrc(src);
    };

    const handlePhotoFile = (file) => {
        if (!file) return;
        pendingPhotoNameRef.current = file.name || 'photo.jpeg';
        openCropModal(URL.createObjectURL(file), { isObjectUrl: true });
    };

    const handleCropConfirm = async (dataUrl) => {
        const name = pendingPhotoNameRef.current || 'photo.jpeg';
        setPhotoPreview(dataUrl);
        setPhotoName(name);
        pendingPhotoNameRef.current = '';
        clearCropDraft();

        if (!studentId) return;
        setSaving(true);
        try {
            const file = await dataUrlToFile(dataUrl, name);
            await uploadStudentPhoto(studentId, file);
            showToast('Фото сохранено');
        } catch (err) {
            showToast(err?.message || 'Не удалось загрузить фото', { error: true });
        } finally {
            setSaving(false);
        }
    };

    const handleCropReset = () => {
        clearCropDraft();
        pendingPhotoNameRef.current = '';
    };

    const handleReplacePhoto = () => {
        setPhotoPreview(null);
        setPhotoName('');
        pendingPhotoNameRef.current = '';
    };

    const buildExperienceBody = async (entry) => {
        const companyName = entry.companyName?.trim() || '';
        // Бэкенд требует companyId > 0 («должно быть больше 0»), без id уходит 0
        const companyId = await resolveCompanyId(companyName, entry.companyId);
        // ExperienceReq в API без webUrl — кладём ссылку в additionalInfo маркером
        const additionalInfo = packExperienceAdditionalInfo(
            entry.additionalInfo || '',
            entry.companyUrl || entry.webUrl || '',
        );

        const experienceType = entry.experienceType === 'PROJECT'
            || entry.activityKind === 'project'
            ? 'PROJECT'
            : 'WORK';

        const body = {
            studentId,
            companyId,
            position: entry.position.trim(),
            startDate: entry.startDate,
            experienceType,
        };
        if (additionalInfo) body.additionalInfo = additionalInfo;
        if (entry.endDate) body.endDate = entry.endDate;
        return { body, companyName, companyId, experienceType };
    };

    const rememberCompany = (companyId, companyName) => {
        if (!companyId || !companyName) return;
        setCompaniesCatalog((prev) => (
            prev.some((item) => Number(item.id) === Number(companyId))
                ? prev
                : [...prev, { id: companyId, name: companyName }]
        ));
    };

    const clearExperienceEditor = () => {
        setEditingExperienceId(null);
        setExperienceDraft({});
        clearExperienceDraft(studentId);
    };

    const resolveEditingExperienceId = (entry = {}) => {
        if (isPersistedExperienceId(editingExperienceId)) return editingExperienceId;
        if (isPersistedExperienceId(entry.id)) return entry.id;
        if (isPersistedExperienceId(experienceDraft.id)) return experienceDraft.id;
        return null;
    };

    const validateExperienceEntry = (entry) => {
        const isProject = entry?.experienceType === 'PROJECT' || entry?.activityKind === 'project';
        if (!entry?.companyName?.trim() && !(Number(entry?.companyId) > 0)) {
            return isProject ? 'Укажите название проекта' : 'Укажите компанию';
        }
        if (!entry?.position?.trim() || !entry?.startDate) {
            return isProject
                ? 'Укажите роль и дату начала'
                : 'Укажите должность и дату начала';
        }
        return '';
    };

    /** Создание нового опыта → очистка формы. */
    const persistExperienceEntry = async (entry) => {
        const { body, companyName, companyId } = await buildExperienceBody(entry);
        const created = await createExperience(body);
        const id = pickExperienceId(created);
        if (!isPersistedExperienceId(id)) {
            throw new Error('Сервер не вернул id опыта — обновите страницу');
        }
        const experienceType = body.experienceType === 'PROJECT' ? 'PROJECT' : 'WORK';
        const saved = {
            ...entry,
            id,
            companyId: companyId || entry.companyId,
            companyName: companyName || entry.companyName || '',
            experienceType,
            activityKind: experienceType === 'PROJECT' ? 'project' : 'work',
        };
        setExperiences((prev) => [...prev, saved]);
        rememberCompany(saved.companyId, saved.companyName);
        clearExperienceEditor();
        return saved;
    };

    /** Обновление существующего опыта → очистка формы (режим создания). */
    const persistExperienceUpdate = async (entry, id) => {
        const { body, companyName, companyId } = await buildExperienceBody(entry);
        await updateExperience(id, body);
        const experienceType = body.experienceType === 'PROJECT' ? 'PROJECT' : 'WORK';
        const saved = {
            ...entry,
            id,
            companyId: companyId || entry.companyId,
            companyName: companyName || entry.companyName || '',
            experienceType,
            activityKind: experienceType === 'PROJECT' ? 'project' : 'work',
        };
        setExperiences((prev) =>
            prev.map((item) => (String(item.id) === String(id) ? { ...item, ...saved } : item)),
        );
        rememberCompany(saved.companyId, saved.companyName);
        clearExperienceEditor();
        return saved;
    };

    /**
     * Сохранить черновик опыта: если editingExperienceId — UPDATE, иначе CREATE.
     * Вызывается и из «Сохранить прогресс», и при «Далее» на шаге 6.
     */
    const flushExperienceDraftIfReady = async () => {
        const entry = {
            companyId: experienceDraft.companyId || undefined,
            companyName: (experienceDraft.companyName || '').trim(),
            companyUrl: (experienceDraft.companyUrl || '').trim(),
            position: (experienceDraft.position || '').trim(),
            additionalInfo: experienceDraft.additionalInfo || '',
            startDate: experienceDraft.startDate || '',
            endDate: experienceDraft.endDate || undefined,
            activityKind: experienceDraft.activityKind === 'project' ? 'project' : 'work',
            id: experienceDraft.id,
        };
        const isEmpty = !entry.position && !entry.startDate && !entry.companyName
            && !(Number(entry.companyId) > 0) && !String(entry.additionalInfo || '').trim()
            && !entry.companyUrl;
        if (isEmpty) {
            clearExperienceDraft(studentId);
            return false;
        }
        if (!entry.position || !entry.startDate) {
            saveExperienceDraft(studentId, { ...experienceDraft, id: editingExperienceId ?? experienceDraft.id });
            return false;
        }
        if (!entry.companyName && !(Number(entry.companyId) > 0)) {
            saveExperienceDraft(studentId, { ...experienceDraft, id: editingExperienceId ?? experienceDraft.id });
            return false;
        }

        const editId = resolveEditingExperienceId(entry);
        if (editId != null) {
            await persistExperienceUpdate(entry, editId);
        } else {
            await persistExperienceEntry(entry);
        }
        return true;
    };

    const handleSelectExperience = (item) => {
        if (!item) return;
        const id = pickExperienceId(item);
        if (!isPersistedExperienceId(id)) {
            showToast('У этой записи нет id — обновите страницу', { error: true });
            return;
        }
        setEditingExperienceId(id);
        const next = {
            id,
            companyId: item.companyId != null ? String(item.companyId) : '',
            companyName: item.companyName || '',
            companyUrl: item.companyUrl || '',
            position: item.position || '',
            startDate: item.startDate || '',
            endDate: item.endDate || '',
            additionalInfo: item.additionalInfo || '',
            experienceType: item.experienceType === 'PROJECT' ? 'PROJECT' : 'WORK',
            activityKind: item.activityKind === 'project' || item.experienceType === 'PROJECT'
                ? 'project'
                : 'work',
        };
        setExperienceDraft(next);
        saveExperienceDraft(studentId, next);
    };

    const handleAddExperience = async (entry) => {
        const error = validateExperienceEntry(entry);
        if (error) {
            showToast(error, { error: true });
            return;
        }
        setSaving(true);
        try {
            await persistExperienceEntry(entry);
            showToast('Опыт добавлен');
        } catch (err) {
            showToast(err?.message || 'Не удалось добавить опыт', { error: true });
        } finally {
            setSaving(false);
        }
    };

    const handleUpdateExperience = async (entry) => {
        const id = resolveEditingExperienceId(entry);
        if (!isPersistedExperienceId(id)) {
            showToast('Нельзя обновить запись без id', { error: true });
            return;
        }
        const error = validateExperienceEntry(entry);
        if (error) {
            showToast(error, { error: true });
            return;
        }
        setSaving(true);
        try {
            await persistExperienceUpdate(entry, id);
            showToast('Опыт обновлён');
        } catch (err) {
            showToast(err?.message || 'Не удалось обновить опыт', { error: true });
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteExperience = async (item) => {
        const id = pickExperienceId(item);
        if (!isPersistedExperienceId(id)) {
            showToast('Нельзя удалить запись без id', { error: true });
            return;
        }
        setSaving(true);
        try {
            await deleteExperience(id);
            setExperiences((prev) => prev.filter((row) => String(row.id) !== String(id)));
            if (String(editingExperienceId) === String(id)) {
                clearExperienceEditor();
            }
            showToast('Опыт удалён');
        } catch (err) {
            showToast(err?.message || 'Не удалось удалить опыт', { error: true });
        } finally {
            setSaving(false);
        }
    };

    const clearEducationEditor = () => {
        setEditingEducationId(null);
        setEducationDraft({});
    };

    const validateEducationEntry = (entry) => {
        const kind = entry?.educationKind === 'course' ? 'course' : 'gov';
        const institutionName = entry?.institutionName?.trim() || '';
        if (kind === 'course') {
            if (!entry?.courseName?.trim() && !entry?.platform?.trim()) {
                return 'Укажите название курса или платформу';
            }
        } else if (!(Number(entry?.educationId) > 0) && !institutionName) {
            return 'Укажите образовательную организацию';
        }
        const hasStart = entry?.startYear != null && entry.startYear !== '';
        const hasEnd = entry?.endYear != null && entry.endYear !== '';
        if (!hasStart || !hasEnd) {
            return 'Укажите год начала и год окончания обучения';
        }
        return '';
    };

    /** POST/PUT /institution: educationId > 0 обязателен, иначе бэкенд ищет «education with id0». */
    const buildEducationBody = async (entry) => {
        const kind = entry?.educationKind === 'course' ? 'course' : 'gov';
        const institutionName = entry?.institutionName?.trim() || '';
        const educationId = await resolveEducationId(
            institutionName,
            entry.educationId,
            educationsCatalog,
            {
                webUrl: entry.webUrl || entry.courseLink || '',
                additionalInfo: entry.educationLevel
                    || entry.direction
                    || entry.courseName
                    || institutionName,
            },
        );
        const educationType = kind === 'course' ? 'COURSE' : 'STATE';
        const direction = (entry.direction || entry.courseName || '').trim();
        const educationLevel = (entry.educationLevel || '').trim();
        const resolvedName = educationsCatalog.find(
            (item) => Number(item.id) === Number(educationId),
        )?.institution || institutionName;

        const rememberCatalogEntry = () => {
            setEducationsCatalog((prev) => (
                prev.some((item) => Number(item.id) === Number(educationId))
                    ? prev
                    : [
                        ...prev,
                        {
                            id: educationId,
                            institution: resolvedName,
                            additionalInfo: educationLevel || resolvedName,
                            webUrl: entry.webUrl || entry.courseLink || '',
                        },
                    ]
            ));
        };

        return {
            body: {
                studentId,
                educationId,
                startYear: Number(entry.startYear),
                endYear: Number(entry.endYear),
                educationType,
                ...(direction ? { direction } : {}),
                ...(educationLevel ? { educationLevel } : {}),
            },
            saved: {
                ...entry,
                educationKind: kind,
                educationType,
                direction,
                educationLevel,
                educationId,
                institutionName: resolvedName,
            },
            rememberCatalogEntry,
        };
    };

    const persistEducationEntry = async (entry) => {
        const { body, saved, rememberCatalogEntry } = await buildEducationBody(entry);
        const created = await createInstitution(body);
        const id = pickInstitutionId(created);
        if (!isPersistedInstitutionId(id)) {
            throw new Error('Сервер не вернул id записи — обновите страницу');
        }
        rememberCatalogEntry();
        const record = { ...saved, id };
        setEducations((prev) => [...prev, record]);
        clearEducationEditor();
        return record;
    };

    const persistEducationUpdate = async (entry, id) => {
        const { body, saved, rememberCatalogEntry } = await buildEducationBody(entry);
        await updateInstitution(id, body);
        rememberCatalogEntry();
        const record = { ...saved, id };
        setEducations((prev) => prev.map((item) => (
            String(item.id) === String(id) ? { ...item, ...record } : item
        )));
        clearEducationEditor();
        return record;
    };

    const handleSelectEducation = (item) => {
        if (!item) return;
        if (!isPersistedInstitutionId(item.id)) {
            showToast('У этой записи нет id — обновите страницу', { error: true });
            return;
        }
        const isCourse = item.educationType === 'COURSE' || item.educationKind === 'course';
        const webUrl = item.webUrl || '';
        setEditingEducationId(item.id);
        setEducationDraft({
            id: item.id,
            educationId: item.educationId != null ? String(item.educationId) : '',
            educationKind: isCourse ? 'course' : 'gov',
            institutionName: item.institutionName || '',
            courseName: isCourse ? (item.direction || '') : '',
            platform: isCourse ? (item.institutionName || '') : '',
            direction: item.direction || '',
            educationLevel: item.educationLevel || '',
            startYear: item.startYear ?? '',
            endYear: item.endYear ?? '',
            webUrl,
            courseLink: isCourse ? webUrl : '',
        });
    };

    const handleAddEducation = async (entry) => {
        const error = validateEducationEntry(entry);
        if (error) {
            showToast(error, { error: true });
            return;
        }
        setSaving(true);
        try {
            const saved = await persistEducationEntry(entry);
            setEducationDraft({ educationKind: saved.educationKind });
            showToast(saved.educationKind === 'course' ? 'Курс добавлен' : 'Образование добавлено');
        } catch (err) {
            showToast(err?.message || 'Не удалось добавить образование', { error: true });
        } finally {
            setSaving(false);
        }
    };

    const handleUpdateEducation = async (entry) => {
        const id = entry?.id ?? editingEducationId;
        if (!isPersistedInstitutionId(id)) {
            showToast('Не удалось сохранить образование без id', { error: true });
            return;
        }
        const error = validateEducationEntry(entry);
        if (error) {
            showToast(error, { error: true });
            return;
        }
        setSaving(true);
        try {
            const saved = await persistEducationUpdate(entry, id);
            setEducationDraft({ educationKind: saved.educationKind });
            showToast('Образование обновлено');
        } catch (err) {
            showToast(err?.message || 'Не удалось обновить образование', { error: true });
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteEducation = async (item) => {
        if (!isPersistedInstitutionId(item?.id)) {
            showToast('Нельзя удалить образование без id', { error: true });
            return;
        }
        setSaving(true);
        try {
            await deleteInstitution(item.id);
            setEducations((prev) => prev.filter((row) => String(row.id) !== String(item.id)));
            if (String(editingEducationId) === String(item.id)) {
                clearEducationEditor();
            }
            showToast('Образование удалено');
        } catch (err) {
            showToast(err?.message || 'Не удалось удалить образование', { error: true });
        } finally {
            setSaving(false);
        }
    };

    const handlePortfolioSubmit = async () => {
        if (saving) return;
        const wasEditing = editingPortfolioId != null;
        setSaving(true);
        try {
            const saved = await commitPortfolioDraft({ requireContent: true });
            if (saved) showToast(wasEditing ? 'Ссылка обновлена' : 'Ссылка добавлена');
        } catch (err) {
            showToast(err?.message || 'Не удалось сохранить ссылку', { error: true });
        } finally {
            setSaving(false);
        }
    };

    const handleEditPortfolio = (item) => {
        if (item?.id == null) {
            showToast('У этой ссылки нет id — обновите страницу', { error: true });
            return;
        }
        setEditingPortfolioId(item.id);
        setPortfolioDraft({
            name: item.name || '',
            description: item.description || '',
            link: item.link || '',
        });
    };

    const handleDeletePortfolio = async (item) => {
        if (item?.id == null) {
            showToast('Нельзя удалить ссылку без id', { error: true });
            return;
        }
        setSaving(true);
        try {
            await deletePortfolio(item.id);
            setPortfolios((prev) => prev.filter((row) => String(row.id) !== String(item.id)));
            if (String(editingPortfolioId) === String(item.id)) {
                setEditingPortfolioId(null);
                setPortfolioDraft(emptyPortfolioDraft());
            }
            showToast('Ссылка удалена');
        } catch (err) {
            showToast(err?.message || 'Не удалось удалить ссылку', { error: true });
        } finally {
            setSaving(false);
        }
    };

    if (bootLoading) {
        return (
            <Layout>
                <Header resumeComplete={false} onMessagesClick={() => navigate('/chats')} />
                <div className="studentCreatorLayout__content">
                    <p style={{ color: '#8e8e93' }}>Загружаем резюме…</p>
                </div>
            </Layout>
        );
    }

    if (bootError) {
        return (
            <Layout>
                <Header resumeComplete={false} onMessagesClick={() => navigate('/chats')} />
                <div className="studentCreatorLayout__content">
                    <p style={{ color: '#e74c3c', maxWidth: 520, textAlign: 'center' }}>{bootError}</p>
                </div>
            </Layout>
        );
    }

    const left = (() => {
        switch (step) {
            case 1:
            case 2:
                return (
                    <StepForm
                        step={step}
                        values={profile}
                        specialties={specialties}
                        onChange={updateProfile}
                        onCourseChange={(course) => updateProfile('course', course)}
                        onGenderChange={(gender) => updateProfile('gender', gender)}
                        onSpecialtyChange={(id) => updateProfile('specialityId', id)}
                        cityOptions={Array.isArray(cityNames) ? cityNames : []}
                    />
                );
            case 3:
                return (
                    <PhotoUploader
                        examples={PHOTO_EXAMPLES}
                        photoSrc={photoPreview}
                        photoName={photoName}
                        onFileSelect={handlePhotoFile}
                        onReplacePhoto={handleReplacePhoto}
                        onExampleSelect={(example) => {
                            if (!example?.src) return;
                            pendingPhotoNameRef.current = example.id
                                ? `${example.id}.jpeg`
                                : 'example.jpeg';
                            openCropModal(example.src);
                        }}
                    />
                );
            case 4:
                return (
                    <ResumeBioForm
                        value={bio}
                        onChange={setBio}
                    />
                );
            case 5:
                return (
                    <SkillsSelection
                        skills={skillsCatalog}
                        selectedSkills={selectedSkills}
                        onSelect={(id, meta = {}) => {
                            setSelectedSkills((prev) => {
                                if (prev.some((item) => String(item) === String(id))) return prev;
                                return [...prev, id];
                            });
                            if (!meta.fromRect) return;
                            // Анимация не блокирует UI — можно сразу жать другие навыки
                            void flySkillChip({
                                fromRect: meta.fromRect,
                                getToEl: () => document.querySelector(
                                    `[data-skill-chip="${CSS.escape(String(id))}"]`
                                ),
                                label: meta.label,
                            });
                        }}
                    />
                );
            case 6:
                return (
                    <ExperienceForm
                        values={experienceDraft}
                        companies={companiesCatalog}
                        editingId={editingExperienceId}
                        onChange={(patch) => {
                            setExperienceDraft((prev) => {
                                const next = {
                                    ...prev,
                                    ...patch,
                                    id: editingExperienceId ?? prev.id,
                                };
                                saveExperienceDraft(studentId, next);
                                return next;
                            });
                        }}
                        onAdd={handleAddExperience}
                        onUpdate={handleUpdateExperience}
                        onCancelEdit={clearExperienceEditor}
                    />
                );
            case 7:
                return (
                    <EducationForm
                        values={educationDraft}
                        educations={educationsCatalog}
                        editingId={editingEducationId}
                        onChange={(patch) => {
                            setEducationDraft((prev) => ({ ...prev, ...patch }));
                        }}
                        onAdd={handleAddEducation}
                        onUpdate={handleUpdateEducation}
                        onCancelEdit={clearEducationEditor}
                    />
                );
            case 8:
                return (
                    <PortfolioLinksForm
                        name={portfolioDraft.name}
                        description={portfolioDraft.description}
                        link={portfolioDraft.link}
                        submitLabel={
                            editingPortfolioId != null || portfolios.length === 0
                                ? 'Сохранить'
                                : 'Добавить'
                        }
                        disabled={saving}
                        onChange={(patch) => {
                            setPortfolioDraft((prev) => ({ ...prev, ...patch }));
                        }}
                        onSubmit={handlePortfolioSubmit}
                    />
                );
            default:
                return null;
        }
    })();

    const right = (() => {
        if (step <= 3) {
            return (
                <CardPreview
                    firstName={profile.firstName || 'Имя'}
                    lastName={profile.lastName || 'Фамилия'}
                    specialty={specialtyName}
                    course={profile.course}
                    photoSrc={photoPreview}
                />
            );
        }
        if (step === 5) {
            return (
                <SkillsAside
                    skills={skillsCatalog}
                    selectedSkills={selectedSkills}
                    memoItems={MEMO_BY_STEP[5] || []}
                    onRemove={(id, meta = {}) => {
                        // Сразу убираем из списка — крошки летят сами, без ожидания
                        if (meta.fromRect) {
                            crumbleSkillChip({ fromRect: meta.fromRect });
                        }
                        setSelectedSkills((prev) =>
                            prev.filter((item) => String(item) !== String(id))
                        );
                    }}
                />
            );
        }
        if (step === 6) {
            return (
                <ExperienceAside
                    items={experiences}
                    editingId={editingExperienceId}
                    memoItems={MEMO_BY_STEP[6] || []}
                    onEdit={handleSelectExperience}
                    onDelete={handleDeleteExperience}
                />
            );
        }
        if (step === 7) {
            return (
                <EducationAside
                    items={educations}
                    editingId={editingEducationId}
                    memoItems={MEMO_BY_STEP[7] || []}
                    onEdit={handleSelectEducation}
                    onDelete={handleDeleteEducation}
                />
            );
        }
        if (step === 8) {
            return (
                <PortfolioLinksAside
                    items={portfolios}
                    onEdit={handleEditPortfolio}
                    onDelete={handleDeletePortfolio}
                />
            );
        }
        return (
            <MemoBlock
                title="Памятка"
                items={MEMO_BY_STEP[step] || []}
            />
        );
    })();

    return (
        <Layout>
            <Header
                resumeComplete={resumeComplete}
                avatarSrc={photoPreview || undefined}
                onMessagesClick={() => navigate('/chats')}
            />
            <div className="studentCreatorLayout__content">
                <div className="studentCreatorLayout__stage">
                    <Grid left={left} right={right} />
                    <StepperFooter
                        currentStep={step}
                        totalSteps={TOTAL_STEPS}
                        maxReachableStep={maxReachableStep}
                        showSkip={step === 6}
                        nextHidden={false}
                        nextDisabled={saving}
                        onBack={handleBack}
                        onNext={handleNext}
                        onSkip={handleNext}
                        onSave={handleSaveProgress}
                        onStepSelect={handleStepSelect}
                    />
                </div>
            </div>
            <div
                className={
                    `studentCreatorSaveToast${toast.visible ? ' is-visible' : ''}`
                    + (toast.error ? ' is-error' : '')
                }
                role="status"
                aria-live="polite"
            >
                {toast.text}
            </div>
            {cropSrc ? (
                <PhotoCropModal
                    src={cropSrc}
                    onCrop={handleCropConfirm}
                    onReset={handleCropReset}
                />
            ) : null}
        </Layout>
    );
};

export default ResumeCreator;
