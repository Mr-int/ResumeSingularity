import { useEffect, useMemo, useState } from 'react';
import { getAllSkills, getAllSpecialities } from '../../../entities/student/index.js';
import { filterCityNames } from '../../../shared/api/cities.js';
import { normalizePortfolioItem } from '../../../shared/lib/portfolio.js';
import { BUSYNESS_OPTIONS, DESIRED_BUSYNESS_OPTIONS, JOB_SEARCH_OPTIONS, toBusynessFormValue } from '../../../entities/student/index.js';
import './profileSectionEditor.css';

import {
    InlineField,
    InlineSelect,
    InlineDate,
    InlineFilePicker,
    StatusChoiceGroup,
} from './InlineControls.jsx';
import { SECTION_TITLES } from '../model/sectionTitles.js';
import { persistProfileSection } from '../model/saveProfileSection.js';

const ProfileSectionEditor = ({
    section,
    student,
    skills = [],
    experiences = [],
    educations = [],
    portfolios = [],
    /** inline — форма прямо в блоке профиля; drawer — боковая панель */
    layout = 'inline',
    onClose,
    onSaved,
}) => {
    const isInline = layout === 'inline';
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [specialities, setSpecialities] = useState([]);
    const [skillsCatalog, setSkillsCatalog] = useState([]);
    const [skillsLoading, setSkillsLoading] = useState(false);
    const [skillsQuery, setSkillsQuery] = useState('');

    const [firstName, setFirstName] = useState(student.firstName || '');
    const [lastName, setLastName] = useState(student.lastName || '');
    const [middleName, setMiddleName] = useState(student.middleName || '');
    const [specialityId, setSpecialityId] = useState(student.specialityId || '');
    const [bio, setBio] = useState(student.bio || '');
    const [city, setCity] = useState(student.city || '');
    const [cityOptions, setCityOptions] = useState([]);
    const [birthDate, setBirthDate] = useState(student.birthDate || '');
    const [jobSearchStatus, setJobSearchStatus] = useState(student.jobSearchStatus || '');
    const [desiredBusyness, setDesiredBusyness] = useState(
        () => toBusynessFormValue(student.desiredBusyness),
    );
    const [busyness, setBusyness] = useState(
        () => toBusynessFormValue(student.busyness),
    );
    const [selectedSkillIds, setSelectedSkillIds] = useState(
        () => (Array.isArray(skills) ? skills : []).map((item) => String(item.id)).filter(Boolean),
    );
    const [avatarFile, setAvatarFile] = useState(null);

    const [portfolioDrafts, setPortfolioDrafts] = useState(() => (
        (Array.isArray(portfolios) ? portfolios : []).map((item) => normalizePortfolioItem(item))
    ));
    const [experienceDrafts, setExperienceDrafts] = useState(() => (
        (Array.isArray(experiences) ? experiences : []).map((item) => ({
            id: item.id,
            companyId: item.companyId || '',
            companyName: item.company || item.companyName || '',
            companyUrl: item.webUrl || item.companyUrl || '',
            position: item.position || '',
            startDate: item.startDate || '',
            endDate: item.current || item.endDate === 'по настоящее время' ? '' : (item.endDate || ''),
            additionalInfo: item.description || item.additionalInfo || '',
            experienceType: item.experienceType === 'PROJECT' || item.activityKind === 'project'
                ? 'PROJECT'
                : 'WORK',
        }))
    ));
    const [educationDrafts, setEducationDrafts] = useState(() => (
        (Array.isArray(educations) ? educations : []).map((item) => ({
            // id — запись /institution; educationId — справочник /education (не путать)
            id: item.id != null && Number(item.id) > 0 ? item.id : null,
            educationId: item.educationId != null && Number(item.educationId) > 0
                ? item.educationId
                : '',
            institutionName: item.name || item.institution || item.institutionName || '',
            direction: item.direction || item.speciality || '',
            educationLevel: item.educationLevel || '',
            startYear: item.startYear || item.startDate || '',
            endYear: item.endYear || item.endDate || '',
            educationType: item.educationType === 'COURSE' ? 'COURSE' : 'STATE',
            webUrl: item.webUrl || '',
        }))
    ));

    useEffect(() => {
        let cancelled = false;
        const loadCatalogs = async () => {
            if (section === 'info') {
                try {
                    const names = await filterCityNames();
                    if (!cancelled) setCityOptions(names);
                } catch {
                    if (!cancelled) setCityOptions([]);
                }
            }
            if (section === 'specialty') {
                const list = await getAllSpecialities();
                if (!cancelled) setSpecialities(Array.isArray(list) ? list : []);
            }
            if (section === 'skills') {
                if (!cancelled) setSkillsLoading(true);
                try {
                    const list = await getAllSkills();
                    if (!cancelled) setSkillsCatalog(Array.isArray(list) ? list : []);
                } catch {
                    if (!cancelled) setSkillsCatalog([]);
                } finally {
                    if (!cancelled) setSkillsLoading(false);
                }
            }
        };
        loadCatalogs();
        return () => {
            cancelled = true;
        };
    }, [section]);

    const cityChoices = useMemo(() => {
        const names = cityOptions
            .map((name) => String(name || '').trim())
            .filter(Boolean);
        const current = String(city || '').trim();
        if (current && !names.includes(current)) {
            return [current, ...names];
        }
        return names;
    }, [cityOptions, city]);

    const title = SECTION_TITLES[section] || 'Редактирование';

    const skillOptions = useMemo(() => {
        const map = new Map();
        [...skillsCatalog, ...skills].forEach((skill) => {
            if (skill?.id == null) return;
            map.set(String(skill.id), skill);
        });
        return [...map.values()].sort((a, b) =>
            String(a.name || '').localeCompare(String(b.name || ''), 'ru'),
        );
    }, [skills, skillsCatalog]);

    const filteredSkillOptions = useMemo(() => {
        const q = skillsQuery.trim().toLowerCase();
        if (!q) return skillOptions;
        return skillOptions.filter((skill) =>
            String(skill.name || '').toLowerCase().includes(q),
        );
    }, [skillOptions, skillsQuery]);

    const toggleSkill = (id) => {
        const key = String(id);
        setSelectedSkillIds((prev) => (
            prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
        ));
    };

    const save = async () => {
        setSaving(true);
        setError('');
        try {
            await persistProfileSection({
                section,
                student,
                avatarFile,
                firstName,
                lastName,
                middleName,
                specialityId,
                bio,
                city,
                cityOptions,
                birthDate,
                jobSearchStatus,
                desiredBusyness,
                busyness,
                selectedSkillIds,
                portfolios,
                portfolioDrafts,
                experiences,
                experienceDrafts,
                educations,
                educationDrafts,
            });
            await onSaved?.();
            onClose?.();
        } catch (err) {
            setError(err?.message || '?? ??????? ?????????');
        } finally {
            setSaving(false);
        }
    };

    const patchExperience = (index, patch) => {
        setExperienceDrafts((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
    };
    const patchEducation = (index, patch) => {
        setEducationDrafts((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
    };
    const patchPortfolio = (index, patch) => {
        setPortfolioDrafts((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
    };

    const inlineActions = (
        <div className="sprInlineActions">
            <button type="button" className="sprInlineBtn sprInlineBtn--ghost" onClick={onClose} disabled={saving}>
                Отмена
            </button>
            <button type="button" className="sprInlineBtn sprInlineBtn--save" onClick={save} disabled={saving}>
                {saving ? 'Сохранение…' : 'Сохранить'}
            </button>
        </div>
    );

    const drawerBody = (
        <>
            {section === 'avatar' ? (
                <label className="profileSectionEditor__field">
                    <span>Новое фото</span>
                    <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(event) => setAvatarFile(event.target.files?.[0] || null)}
                    />
                </label>
            ) : null}

            {section === 'name' ? (
                <>
                    <label className="profileSectionEditor__field">
                        <span>Имя</span>
                        <input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                    </label>
                    <label className="profileSectionEditor__field">
                        <span>Фамилия</span>
                        <input value={lastName} onChange={(e) => setLastName(e.target.value)} />
                    </label>
                    <label className="profileSectionEditor__field">
                        <span>Отчество</span>
                        <input value={middleName} onChange={(e) => setMiddleName(e.target.value)} />
                    </label>
                </>
            ) : null}

            {section === 'specialty' ? (
                <label className="profileSectionEditor__field">
                    <span>Специальность</span>
                    <select value={specialityId || ''} onChange={(e) => setSpecialityId(e.target.value)}>
                        <option value="">Выберите</option>
                        {specialities.map((item) => (
                            <option key={item.id} value={item.id}>{item.name}</option>
                        ))}
                    </select>
                </label>
            ) : null}

            {section === 'bio' ? (
                <label className="profileSectionEditor__field">
                    <span>Текст</span>
                    <textarea rows={8} maxLength={2000} value={bio} onChange={(e) => setBio(e.target.value)} />
                </label>
            ) : null}

            {section === 'info' ? (
                <>
                    <label className="profileSectionEditor__field">
                        <span>Город</span>
                        <select value={city || ''} onChange={(e) => setCity(e.target.value)}>
                            <option value="">Выберите город</option>
                            {cityChoices.map((name) => (
                                <option key={name} value={name}>{name}</option>
                            ))}
                        </select>
                    </label>
                    <label className="profileSectionEditor__field">
                        <span>Дата рождения</span>
                        <input type="date" value={birthDate || ''} onChange={(e) => setBirthDate(e.target.value)} />
                    </label>
                </>
            ) : null}

            {section === 'status' ? (
                <div className="sprEditSheet__stack">
                    <StatusChoiceGroup
                        label="Статус поиска"
                        options={JOB_SEARCH_OPTIONS}
                        value={jobSearchStatus || ''}
                        onChange={setJobSearchStatus}
                        allowEmpty
                        className="sprStatusChoices--jobSearch"
                    />
                    <StatusChoiceGroup
                        label="Желаемый формат"
                        options={DESIRED_BUSYNESS_OPTIONS}
                        value={desiredBusyness || ''}
                        onChange={setDesiredBusyness}
                        allowEmpty
                        emptyLabel="Не указан"
                    />
                    <StatusChoiceGroup
                        label="Имеется занятость"
                        options={BUSYNESS_OPTIONS}
                        value={busyness || ''}
                        onChange={setBusyness}
                        allowEmpty
                        emptyLabel="Не указана"
                    />
                </div>
            ) : null}

            {section === 'skills' ? (
                <div className="profileSectionEditor__skills">
                    {(filteredSkillOptions.length ? filteredSkillOptions : skillOptions).map((skill) => {
                        const id = String(skill.id);
                        const active = selectedSkillIds.includes(id);
                        return (
                            <button
                                key={id}
                                type="button"
                                className={`profileSectionEditor__skill${active ? ' is-active' : ''}`}
                                onClick={() => toggleSkill(id)}
                            >
                                {skill.name}
                            </button>
                        );
                    })}
                </div>
            ) : null}

            {section === 'portfolio' || section === 'experience' || section === 'education' ? (
                <p className="profileSectionEditor__error">Используйте inline-редактирование в профиле</p>
            ) : null}

            {error ? <p className="profileSectionEditor__error">{error}</p> : null}
        </>
    );

    const inlineBody = (
        <div className="sprEditSheet">
            {section === 'avatar' ? (
                <InlineFilePicker
                    label="Добавить фото"
                    accept="image/jpeg,image/png,image/webp"
                    fileName={avatarFile?.name || ''}
                    onChange={(event) => setAvatarFile(event.target.files?.[0] || null)}
                />
            ) : null}

            {section === 'name' ? (
                <div className="sprEditSheet__stack">
                    <InlineField label="Имя">
                        <input value={firstName} placeholder="Имя" onChange={(e) => setFirstName(e.target.value)} />
                    </InlineField>
                    <InlineField label="Фамилия">
                        <input value={lastName} placeholder="Фамилия" onChange={(e) => setLastName(e.target.value)} />
                    </InlineField>
                    <InlineField label="Отчество">
                        <input value={middleName} placeholder="Необязательно" onChange={(e) => setMiddleName(e.target.value)} />
                    </InlineField>
                </div>
            ) : null}

            {section === 'specialty' ? (
                <InlineSelect
                    label="Специальность"
                    value={specialityId || ''}
                    onChange={(e) => setSpecialityId(e.target.value)}
                >
                    <option value="">Выберите специальность</option>
                    {specialities.map((item) => (
                        <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                </InlineSelect>
            ) : null}

            {section === 'bio' ? (
                <InlineField label="О себе" className="sprField--area">
                    <textarea
                        rows={6}
                        maxLength={2000}
                        value={bio}
                        placeholder="Расскажите о себе"
                        onChange={(e) => setBio(e.target.value)}
                    />
                    <span className="sprField__hint">{bio.length}/2000</span>
                </InlineField>
            ) : null}

            {section === 'info' ? (
                <div className="sprEditSheet__stack">
                    <InlineDate
                        label="Дата рождения"
                        value={birthDate}
                        onChange={(e) => setBirthDate(e.target.value)}
                    />
                    <InlineSelect
                        label="Город"
                        value={city || ''}
                        onChange={(e) => setCity(e.target.value)}
                    >
                        <option value="">Выберите город</option>
                        {cityChoices.map((name) => (
                            <option key={name} value={name}>{name}</option>
                        ))}
                    </InlineSelect>
                </div>
            ) : null}

            {section === 'status' ? (
                <div className="sprEditSheet__stack">
                    <StatusChoiceGroup
                        label="Статус поиска"
                        options={JOB_SEARCH_OPTIONS}
                        value={jobSearchStatus || ''}
                        onChange={setJobSearchStatus}
                        allowEmpty
                        className="sprStatusChoices--jobSearch"
                    />
                    <StatusChoiceGroup
                        label="Желаемый формат"
                        options={DESIRED_BUSYNESS_OPTIONS}
                        value={desiredBusyness || ''}
                        onChange={setDesiredBusyness}
                        allowEmpty
                        emptyLabel="Не указан"
                    />
                    <StatusChoiceGroup
                        label="Имеется занятость"
                        options={BUSYNESS_OPTIONS}
                        value={busyness || ''}
                        onChange={setBusyness}
                        allowEmpty
                        emptyLabel="Не указана"
                    />
                </div>
            ) : null}

            {section === 'skills' ? (
                <div className="sprEditSheet__stack">
                    <InlineField label="Поиск">
                        <input
                            type="search"
                            value={skillsQuery}
                            placeholder="Найти навык"
                            autoComplete="off"
                            onChange={(e) => setSkillsQuery(e.target.value)}
                        />
                    </InlineField>
                    {skillsLoading ? (
                        <p className="sprEditSheet__hint">Загрузка каталога навыков…</p>
                    ) : null}
                    {!skillsLoading && skillOptions.length <= (Array.isArray(skills) ? skills.length : 0) ? (
                        <p className="sprEditSheet__hint">
                            Каталог навыков пуст или не загрузился — доступны только уже выбранные.
                        </p>
                    ) : null}
                    <div className="sprEditSheet__skills">
                        {filteredSkillOptions.map((skill) => {
                            const id = String(skill.id);
                            const active = selectedSkillIds.includes(id);
                            return (
                                <button
                                    key={id}
                                    type="button"
                                    className={`sprSkillChip${active ? ' is-active' : ''}`}
                                    onClick={() => toggleSkill(id)}
                                >
                                    {skill.name}
                                </button>
                            );
                        })}
                    </div>
                    {!skillsLoading && filteredSkillOptions.length === 0 ? (
                        <p className="sprEditSheet__hint">Ничего не найдено</p>
                    ) : null}
                </div>
            ) : null}

            {section === 'portfolio' ? (
                <div className="sprEditSheet__list">
                    {portfolioDrafts.map((draft, index) => (
                        <article key={draft.id ?? `new-${index}`} className="sprEditCard">
                            <InlineField label="Название">
                                <input
                                    value={draft.name}
                                    placeholder="Название проекта"
                                    onChange={(e) => patchPortfolio(index, { name: e.target.value })}
                                />
                            </InlineField>
                            <InlineField label="Описание">
                                <input
                                    value={draft.description}
                                    placeholder="Краткое описание"
                                    onChange={(e) => patchPortfolio(index, { description: e.target.value })}
                                />
                            </InlineField>
                            <InlineField label="Ссылка">
                                <input
                                    value={draft.link}
                                    placeholder="https://"
                                    onChange={(e) => patchPortfolio(index, { link: e.target.value })}
                                />
                            </InlineField>
                            <button
                                type="button"
                                className="sprInlineRemove"
                                onClick={() => setPortfolioDrafts((prev) => prev.filter((_, i) => i !== index))}
                            >
                                Удалить
                            </button>
                        </article>
                    ))}
                    <button
                        type="button"
                        className="sprInlineAdd"
                        onClick={() => setPortfolioDrafts((prev) => [...prev, { id: null, name: '', description: '', link: '' }])}
                    >
                        <span aria-hidden="true">＋</span>
                        Добавить ссылку
                    </button>
                </div>
            ) : null}

            {section === 'experience' ? (
                <div className="sprEditSheet__list sprEditSheet__list--grid">
                    {experienceDrafts.map((draft, index) => {
                        const isProject = draft.experienceType === 'PROJECT';
                        return (
                            <article
                                key={draft.id ?? `new-${index}`}
                                className={
                                    'sprEditCard sprEditCard--experience'
                                    + (isProject ? ' sprEditCard--project' : ' sprEditCard--work')
                                }
                            >
                                <InlineSelect
                                    label="Тип"
                                    value={draft.experienceType}
                                    onChange={(e) => patchExperience(index, { experienceType: e.target.value })}
                                >
                                    <option value="WORK">Опыт работы</option>
                                    <option value="PROJECT">Проект</option>
                                </InlineSelect>
                                <InlineField label={isProject ? 'Проект' : 'Организация'}>
                                    <input
                                        value={draft.companyName}
                                        placeholder={isProject ? 'Название проекта' : 'Компания'}
                                        onChange={(e) => patchExperience(index, { companyName: e.target.value })}
                                    />
                                </InlineField>
                                <InlineField label="Роль">
                                    <input
                                        value={draft.position}
                                        placeholder="Должность / роль"
                                        onChange={(e) => patchExperience(index, { position: e.target.value })}
                                    />
                                </InlineField>
                                <div className="sprEditSheet__row">
                                    <InlineDate
                                        label="Начало"
                                        value={draft.startDate}
                                        onChange={(e) => patchExperience(index, { startDate: e.target.value })}
                                    />
                                    <InlineDate
                                        label="Окончание"
                                        value={draft.endDate}
                                        onChange={(e) => patchExperience(index, { endDate: e.target.value })}
                                    />
                                </div>
                                <InlineField label="Описание" className="sprField--area">
                                    <textarea
                                        rows={3}
                                        value={draft.additionalInfo}
                                        placeholder="Что делали"
                                        onChange={(e) => patchExperience(index, { additionalInfo: e.target.value })}
                                    />
                                </InlineField>
                                <InlineField label="Ссылка">
                                    <input
                                        value={draft.companyUrl}
                                        placeholder="https://"
                                        onChange={(e) => patchExperience(index, { companyUrl: e.target.value })}
                                    />
                                </InlineField>
                                <button
                                    type="button"
                                    className="sprInlineRemove"
                                    onClick={() => setExperienceDrafts((prev) => prev.filter((_, i) => i !== index))}
                                >
                                    Удалить
                                </button>
                            </article>
                        );
                    })}
                    <button
                        type="button"
                        className="sprInlineAdd"
                        onClick={() => setExperienceDrafts((prev) => [...prev, {
                            id: null,
                            companyId: '',
                            companyName: '',
                            companyUrl: '',
                            position: '',
                            startDate: '',
                            endDate: '',
                            additionalInfo: '',
                            experienceType: 'WORK',
                        }])}
                    >
                        <span aria-hidden="true">＋</span>
                        Добавить запись
                    </button>
                </div>
            ) : null}

            {section === 'education' ? (
                <div className="sprEditSheet__list sprEditSheet__list--grid">
                    {educationDrafts.map((draft, index) => {
                        const isCourse = draft.educationType === 'COURSE';
                        return (
                            <article
                                key={draft.id ?? `new-${index}`}
                                className={
                                    'sprEditCard sprEditCard--education'
                                    + (isCourse ? ' sprEditCard--course' : ' sprEditCard--state')
                                }
                            >
                                <InlineSelect
                                    label="Тип"
                                    value={draft.educationType}
                                    onChange={(e) => patchEducation(index, { educationType: e.target.value })}
                                >
                                    <option value="STATE">Гос. образование</option>
                                    <option value="COURSE">Онлайн-курс</option>
                                </InlineSelect>
                                <InlineField label={isCourse ? 'Платформа / курс' : 'Учебное заведение'}>
                                    <input
                                        value={draft.institutionName}
                                        placeholder={isCourse ? 'Coursera / Skillbox' : 'Университет'}
                                        onChange={(e) => patchEducation(index, { institutionName: e.target.value })}
                                    />
                                </InlineField>
                                <InlineField label="Направление">
                                    <input
                                        value={draft.direction}
                                        placeholder="Направление"
                                        onChange={(e) => patchEducation(index, { direction: e.target.value })}
                                    />
                                </InlineField>
                                <InlineField label="Уровень">
                                    <input
                                        value={draft.educationLevel}
                                        placeholder="Бакалавриат / курс"
                                        onChange={(e) => patchEducation(index, { educationLevel: e.target.value })}
                                    />
                                </InlineField>
                                <div className="sprEditSheet__row">
                                    <InlineField label="Начало">
                                        <input
                                            type="number"
                                            value={draft.startYear}
                                            placeholder="2020"
                                            onChange={(e) => patchEducation(index, { startYear: e.target.value })}
                                        />
                                    </InlineField>
                                    <InlineField label="Окончание">
                                        <input
                                            type="number"
                                            value={draft.endYear}
                                            placeholder="2024"
                                            onChange={(e) => patchEducation(index, { endYear: e.target.value })}
                                        />
                                    </InlineField>
                                </div>
                                <button
                                    type="button"
                                    className="sprInlineRemove"
                                    onClick={() => setEducationDrafts((prev) => prev.filter((_, i) => i !== index))}
                                >
                                    Удалить
                                </button>
                            </article>
                        );
                    })}
                    <button
                        type="button"
                        className="sprInlineAdd"
                        onClick={() => setEducationDrafts((prev) => [...prev, {
                            id: null,
                            educationId: '',
                            institutionName: '',
                            direction: '',
                            educationLevel: '',
                            startYear: '',
                            endYear: '',
                            educationType: 'STATE',
                            webUrl: '',
                        }])}
                    >
                        <span aria-hidden="true">＋</span>
                        Добавить запись
                    </button>
                </div>
            ) : null}

            {error ? <p className="profileSectionEditor__error">{error}</p> : null}
        </div>
    );

    if (isInline) {
        const isLongSection = section === 'experience'
            || section === 'education'
            || section === 'portfolio'
            || section === 'skills';
        return (
            <div
                className={`profileSectionEditor profileSectionEditor--inline profileSectionEditor--${section}`}
                role="group"
                aria-label={title}
            >
                {inlineActions}
                {inlineBody}
                {isLongSection ? inlineActions : null}
            </div>
        );
    }

    return (
        <div className="profileSectionEditor" role="dialog" aria-modal="true" aria-label={title}>
            <div className="profileSectionEditor__backdrop" onClick={onClose} />
            <div className="profileSectionEditor__panel">
                <header className="profileSectionEditor__head">
                    <h3>{title}</h3>
                    <button type="button" className="profileSectionEditor__close" onClick={onClose}>
                        Закрыть
                    </button>
                </header>
                <div className="profileSectionEditor__body">
                    {drawerBody}
                </div>
                <footer className="profileSectionEditor__foot">
                    <button type="button" className="profileSectionEditor__cancel" onClick={onClose} disabled={saving}>
                        Отмена
                    </button>
                    <button type="button" className="profileSectionEditor__save" onClick={save} disabled={saving}>
                        {saving ? 'Сохранение…' : 'Сохранить'}
                    </button>
                </footer>
            </div>
        </div>
    );
};

export default ProfileSectionEditor;
