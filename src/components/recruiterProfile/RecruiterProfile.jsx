import { useEffect, useRef, useState } from 'react';
import { patchRecruiter, uploadRecruiterPhoto } from '../../services/accountApi.js';
import { filterCityNames } from '../../services/getApi.js';
import { getImageUrl } from '../../config/api.js';
import { formatRuPhoneInput, normalizePhoneNumber } from '../../utils/registrationIdentity.js';
import CitySelect from '../resumeCreator/StepForm/CitySelect/CitySelect.jsx';
import '../studentProfileResume/studentProfileResume.css';
import './recruiterProfile.css';

const COOPERATION_OPTIONS = [
    { value: 'SEMESTER_PROJECT', label: 'Проектная активность на семестр (может не оплачиваться)' },
    { value: 'SUMMER_PRACTICE', label: 'Летняя профессиональная практика (может не оплачиваться)' },
    { value: 'INTERNSHIP', label: 'Стажировка (оплачивается, оформление по СМЗ/ИП)' },
    { value: 'VACANCY', label: 'Вакансия (оплачивается, оформление по ТК РФ)' },
    { value: 'OTHER', label: 'Другое' },
];

const COOPERATION_VALUES = COOPERATION_OPTIONS.map((option) => option.value);
const LOCAL_FORMATS_PREFIX = 'recruiter-cooperation-formats:';

/**
 * Бэкенд рекрутера хранит только один cooperationFormat (enum). Полный набор
 * выбранных форматов сохраняем в localStorage, а в API отправляем первый —
 * так контракт не нарушается. Когда сервер поддержит массив, local-слой можно
 * убрать (см. отчёт).
 */
const localFormatsKey = (id) => `${LOCAL_FORMATS_PREFIX}${id ?? 'me'}`;

const readLocalFormats = (id) => {
    if (typeof window === 'undefined') return null;
    try {
        const raw = window.localStorage.getItem(localFormatsKey(id));
        if (raw == null) return null;
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return null;
        return parsed.filter((value) => COOPERATION_VALUES.includes(value));
    } catch {
        return null;
    }
};

const writeLocalFormats = (id, values) => {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(localFormatsKey(id), JSON.stringify(values));
    } catch {
        // Приватный режим/переполнение — не блокируем сохранение анкеты.
    }
};

const textOrEmpty = (value) => {
    const text = String(value ?? '').trim();
    return text || 'Не указано';
};

const initialsOf = (profile) => {
    const letters = [profile?.firstName, profile?.lastName]
        .map((part) => String(part || '').trim().charAt(0))
        .filter(Boolean)
        .join('')
        .toUpperCase();
    return letters || 'Р';
};

const sameText = (left, right) => String(left ?? '').trim() === String(right ?? '').trim();

const NAME_RE = /^[a-zA-Zа-яёА-ЯЁ']+(?:[ -][a-zA-Zа-яёА-ЯЁ']+)*$/;
const TG_RE = /^@?[a-zA-Z0-9_]{5,32}$/;
const TG_NAME_MAX = 32;
const COMPANY_MAX = 100;
const PHOTO_TYPES = ['image/jpeg', 'image/png'];
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

const sanitizeTelegram = (raw) => {
    const value = String(raw ?? '').replace(/[^a-zA-Z0-9_@]/g, '');
    const name = value.replace(/@/g, '').slice(0, TG_NAME_MAX);
    return value.startsWith('@') || name ? `@${name}` : '';
};

/** Формат проверяем только у изменённого поля: при регистрации ФИО проверялось лишь на пустоту. */
const nameError = (value, saved, label, required) => {
    const text = String(value ?? '').trim();
    if (!text) return required ? `Укажите ${label}` : '';
    if (sameText(value, saved)) return '';
    if (text.length < 2 || text.length > 50) return 'От 2 до 50 символов';
    if (!NAME_RE.test(text)) return 'Только буквы, пробел, дефис и апостроф';
    return '';
};

/** Маска оставляет «+7» и «@» в пустом поле — это не ввод. */
const hasPhoneDigits = (value) => String(value ?? '').replace(/\D/g, '').length > 1;
const hasTelegramName = (value) => String(value ?? '').replace(/@/g, '').trim().length > 0;

const photoError = (file) => {
    if (!file) return '';
    if (!PHOTO_TYPES.includes(file.type)) return 'Только JPG или PNG';
    if (file.size > PHOTO_MAX_BYTES) return 'Файл больше 5 МБ';
    return '';
};

const RecruiterProfile = ({ profile, onSaved }) => {
    const [open, setOpen] = useState(false);
    const [firstName, setFirstName] = useState(profile?.firstName || '');
    const [lastName, setLastName] = useState(profile?.lastName || '');
    const [middleName, setMiddleName] = useState(profile?.middleName || '');
    const [companyName, setCompanyName] = useState(profile?.companyName || '');
    const [city, setCity] = useState(profile?.city || '');
    const [phoneNumber, setPhoneNumber] = useState(() => formatRuPhoneInput(profile?.phoneNumber || ''));
    const [cityOptions, setCityOptions] = useState([]);
    const photoInputRef = useRef(null);
    const [telegramUsername, setTelegramUsername] = useState(profile?.telegramUsername || '');
    const [formats, setFormats] = useState(() => {
        const local = readLocalFormats(profile?.id);
        if (local) return local;
        return profile?.cooperationFormat ? [profile.cooperationFormat] : [];
    });
    const [later, setLater] = useState(() => {
        const local = readLocalFormats(profile?.id);
        if (local) return local.length === 0;
        return !profile?.cooperationFormat;
    });
    const [savedFormats, setSavedFormats] = useState(() => {
        const local = readLocalFormats(profile?.id);
        if (local) return local;
        return profile?.cooperationFormat ? [profile.cooperationFormat] : [];
    });
    const [photoFile, setPhotoFile] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [saved, setSaved] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const focusErrorRef = useRef(false);

    useEffect(() => {
        setFirstName(profile?.firstName || '');
        setLastName(profile?.lastName || '');
        setMiddleName(profile?.middleName || '');
        setCompanyName(profile?.companyName || '');
        setCity(profile?.city || '');
        setPhoneNumber(formatRuPhoneInput(profile?.phoneNumber || ''));
        setTelegramUsername(profile?.telegramUsername || '');
        const local = readLocalFormats(profile?.id);
        const nextFormats = local ?? (profile?.cooperationFormat ? [profile.cooperationFormat] : []);
        setFormats(nextFormats);
        setLater(local ? local.length === 0 : !profile?.cooperationFormat);
        setSavedFormats(nextFormats);
        setPhotoFile(null);
        setFieldErrors({});
    }, [profile]);

    useEffect(() => {
        if (!focusErrorRef.current || !open) return;
        focusErrorRef.current = false;
        const firstKey = Object.keys(fieldErrors)[0];
        if (firstKey) document.getElementById(`recruiter-${firstKey}`)?.focus();
    }, [fieldErrors, open]);

    useEffect(() => {
        let cancelled = false;
        filterCityNames()
            .then((names) => {
                if (!cancelled) setCityOptions(names);
            })
            .catch(() => {
                if (!cancelled) setCityOptions([]);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const clearFieldError = (key) => {
        // Сообщение об успехе относится только к последнему сохранению.
        if (saved) setSaved(false);
        setFieldErrors((prev) => {
            if (!prev[key]) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const validate = () => {
        const company = companyName.trim();
        const telegram = telegramUsername.trim();
        const errors = {
            photo: photoError(photoFile),
            firstName: nameError(firstName, profile?.firstName, 'имя', true),
            lastName: nameError(lastName, profile?.lastName, 'фамилию', true),
            middleName: nameError(middleName, profile?.middleName, 'отчество', false),
            companyName: !company
                ? 'Укажите компанию'
                : !sameText(companyName, profile?.companyName) && company.length > COMPANY_MAX
                    ? `Не длиннее ${COMPANY_MAX} символов`
                    : '',
            city: city.trim() ? '' : 'Выберите город',
            phoneNumber: hasPhoneDigits(phoneNumber) && !normalizePhoneNumber(phoneNumber)
                ? 'Формат +79991234567'
                : '',
            telegramUsername: hasTelegramName(telegram) && !TG_RE.test(telegram)
                ? 'От 5 до 32 символов: латиница, цифры, _'
                : '',
        };
        return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
    };

    const handleSave = async () => {
        const errors = validate();
        setFieldErrors(errors);
        if (Object.keys(errors).length > 0) {
            focusErrorRef.current = true;
            setOpen(true);
            setError('');
            setSaved(false);
            return;
        }

        const body = {};
        if (!sameText(firstName, profile?.firstName) && firstName.trim()) body.firstName = firstName.trim();
        if (!sameText(lastName, profile?.lastName) && lastName.trim()) body.lastName = lastName.trim();
        // Необязательные поля можно очистить: пустое значение тоже является изменением.
        if (!sameText(middleName, profile?.middleName)) body.middleName = middleName.trim();
        if (!sameText(companyName, profile?.companyName) && companyName.trim()) body.companyName = companyName.trim();
        if (!sameText(city, profile?.city) && city.trim()) body.city = city.trim();
        const savedPhone = formatRuPhoneInput(profile?.phoneNumber || '');
        if (!sameText(phoneNumber, savedPhone)) {
            body.phoneNumber = hasPhoneDigits(phoneNumber) ? normalizePhoneNumber(phoneNumber) : '';
        }
        if (!sameText(telegramUsername, profile?.telegramUsername)) {
            body.telegramUsername = telegramUsername.trim();
        }
        const primaryFormat = formats[0] || '';
        if (!sameText(primaryFormat, profile?.cooperationFormat)) {
            // "Выберу позже" очищает формат (null), иначе уходит первый выбранный enum.
            body.cooperationFormat = primaryFormat || null;
        }
        const formatsChanged = formats.length !== savedFormats.length
            || formats.some((value, index) => value !== savedFormats[index]);

        if (Object.keys(body).length === 0 && !photoFile && !formatsChanged) {
            setSaved(false);
            setError('Нет изменений для сохранения');
            return;
        }

        setSaving(true);
        setError('');
        setSaved(false);
        try {
            if (Object.keys(body).length > 0) {
                await patchRecruiter(profile.id, body);
            }
            if (photoFile) {
                await uploadRecruiterPhoto(profile.id, photoFile);
            }
            writeLocalFormats(profile?.id, formats);
            setSavedFormats(formats);
            setSaved(true);
            await onSaved?.();
        } catch (err) {
            setError(err?.message || 'Не удалось сохранить');
        } finally {
            setSaving(false);
        }
    };

    const handlePhotoChange = (event) => {
        const file = event.target.files?.[0] || null;
        setPhotoFile(file);
        if (saved) setSaved(false);
        const message = photoError(file);
        setFieldErrors((prev) => {
            const next = { ...prev };
            if (message) next.photo = message;
            else delete next.photo;
            return next;
        });
    };

    const fieldClass = (key) =>
        `recruiterProfile__field${fieldErrors[key] ? ' recruiterProfile__field--error' : ''}`;

    const errorProps = (key) => (fieldErrors[key]
        ? { 'aria-invalid': true, 'aria-describedby': `recruiter-${key}-error` }
        : {});

    const renderError = (key) => (fieldErrors[key] ? (
        <span id={`recruiter-${key}-error`} className="recruiterProfile__fieldError">
            {fieldErrors[key]}
        </span>
    ) : null);

    const photoUrl = profile?.imagePath ? getImageUrl(profile.imagePath) : '';
    const shownFirst = profile?.firstName || 'Имя';
    const shownLast = profile?.lastName || 'Фамилия';
    const company = profile?.companyName || 'Компания';

    return (
        <div className="studentProfileResume recruiterProfile">
            <div className="studentProfileResume__layout">
                <aside className="studentProfileResume__sidebar">
                    <header className="studentProfileResume__profileCard">
                        <div className="studentProfileResume__avatar">
                            {photoUrl ? (
                                <img src={photoUrl} alt="" className="studentProfileResume__avatarImg" />
                            ) : (
                                <span className="recruiterProfile__initials">{initialsOf(profile)}</span>
                            )}
                        </div>
                        <div className="studentProfileResume__identity">
                            <h1 className="studentProfileResume__name">
                                <span>{shownFirst}</span>
                                <span>{shownLast}</span>
                            </h1>
                        </div>
                        <div className="studentProfileResume__identity studentProfileResume__identity--specialty">
                            <p className="studentProfileResume__specialty">{company}</p>
                        </div>
                    </header>
                </aside>

                <main className="studentProfileResume__main">
                    <section className="recruiterProfile__panel" aria-label="Профиль работодателя">
                        <button
                            type="button"
                            className="recruiterProfile__toggle"
                            aria-expanded={open}
                            onClick={() => setOpen((prev) => !prev)}
                        >
                            <span>Анкета работодателя</span>
                            <span className={`recruiterProfile__chevron${open ? ' is-open' : ''}`} aria-hidden="true" />
                        </button>

                        {open ? (
                            <div className="recruiterProfile__body">
                                <div className={fieldClass('photo')}>
                                    <span>Фото</span>
                                    <button
                                        id="recruiter-photo"
                                        type="button"
                                        className="recruiterProfile__drop"
                                        onClick={() => photoInputRef.current?.click()}
                                        {...errorProps('photo')}
                                    >
                                        <span className="recruiterProfile__dropTitle">
                                            {photoFile ? photoFile.name : 'Нажмите, чтобы выбрать фото'}
                                        </span>
                                        <span className="recruiterProfile__dropHint">JPG или PNG</span>
                                    </button>
                                    <input
                                        ref={photoInputRef}
                                        className="recruiterProfile__file"
                                        type="file"
                                        accept="image/jpeg,image/png"
                                        onChange={handlePhotoChange}
                                    />
                                    {renderError('photo')}
                                </div>
                                <div className="recruiterProfile__grid">
                                    <label className={fieldClass('firstName')}>
                                        <span>Имя</span>
                                        <input
                                            id="recruiter-firstName"
                                            value={firstName}
                                            placeholder="Иван"
                                            onChange={(e) => {
                                                setFirstName(e.target.value);
                                                clearFieldError('firstName');
                                            }}
                                            {...errorProps('firstName')}
                                        />
                                        {renderError('firstName')}
                                    </label>
                                    <label className={fieldClass('lastName')}>
                                        <span>Фамилия</span>
                                        <input
                                            id="recruiter-lastName"
                                            value={lastName}
                                            placeholder="Иванов"
                                            onChange={(e) => {
                                                setLastName(e.target.value);
                                                clearFieldError('lastName');
                                            }}
                                            {...errorProps('lastName')}
                                        />
                                        {renderError('lastName')}
                                    </label>
                                </div>
                                <label className={fieldClass('middleName')}>
                                    <span>Отчество</span>
                                    <input
                                        id="recruiter-middleName"
                                        value={middleName}
                                        placeholder="Иванович"
                                        onChange={(e) => {
                                            setMiddleName(e.target.value);
                                            clearFieldError('middleName');
                                        }}
                                        {...errorProps('middleName')}
                                    />
                                    {renderError('middleName')}
                                </label>
                                <label className={fieldClass('companyName')}>
                                    <span>Компания</span>
                                    <input
                                        id="recruiter-companyName"
                                        value={companyName}
                                        placeholder="Название компании"
                                        onChange={(e) => {
                                            setCompanyName(e.target.value);
                                            clearFieldError('companyName');
                                        }}
                                        {...errorProps('companyName')}
                                    />
                                    {renderError('companyName')}
                                </label>
                                <div className={fieldClass('city')}>
                                    <span>Город</span>
                                    <CitySelect
                                        id="recruiter-city"
                                        value={city}
                                        options={cityOptions}
                                        placeholder="Выберите город"
                                        onChange={(value) => {
                                            setCity(value);
                                            clearFieldError('city');
                                        }}
                                    />
                                    {renderError('city')}
                                </div>
                                <div className="recruiterProfile__static">
                                    <span>Логин</span>
                                    <p>{textOrEmpty(profile?.username)}</p>
                                </div>
                                <div className="recruiterProfile__static">
                                    <span>Почта</span>
                                    <p>{textOrEmpty(profile?.email)}</p>
                                </div>
                                <div className="recruiterProfile__grid">
                                    <label className={fieldClass('phoneNumber')}>
                                        <span>Телефон</span>
                                        <input
                                            id="recruiter-phoneNumber"
                                            type="tel"
                                            inputMode="tel"
                                            value={phoneNumber}
                                            placeholder="+7"
                                            onChange={(e) => {
                                                setPhoneNumber(formatRuPhoneInput(e.target.value));
                                                clearFieldError('phoneNumber');
                                            }}
                                            {...errorProps('phoneNumber')}
                                        />
                                        {renderError('phoneNumber')}
                                    </label>
                                    <label className={fieldClass('telegramUsername')}>
                                        <span>Telegram</span>
                                        <input
                                            id="recruiter-telegramUsername"
                                            value={telegramUsername}
                                            placeholder="@username"
                                            onChange={(e) => {
                                                setTelegramUsername(sanitizeTelegram(e.target.value));
                                                clearFieldError('telegramUsername');
                                            }}
                                            {...errorProps('telegramUsername')}
                                        />
                                        {renderError('telegramUsername')}
                                    </label>
                                </div>

                                <h3 className="recruiterProfile__subtitle">Формат сотрудничества</h3>
                                <p className="recruiterProfile__hint">
                                    Можно выбрать несколько форматов. Сервер сохраняет первый выбранный,
                                    полный набор — в этом браузере.
                                </p>
                                <div className="recruiterProfile__choices" role="group" aria-label="Формат сотрудничества">
                                    {COOPERATION_OPTIONS.map((option) => {
                                        const checked = formats.includes(option.value);
                                        return (
                                            <label
                                                key={option.value}
                                                className={`recruiterProfile__choice${checked ? ' is-selected' : ''}`}
                                            >
                                                <input
                                                    className="recruiterProfile__radio"
                                                    type="checkbox"
                                                    name="cooperationFormats"
                                                    value={option.value}
                                                    checked={checked}
                                                    onChange={() => {
                                                        setSaved(false);
                                                        setLater(false);
                                                        setFormats((prev) => (
                                                            prev.includes(option.value)
                                                                ? prev.filter((value) => value !== option.value)
                                                                : [...prev, option.value]
                                                        ));
                                                    }}
                                                />
                                                <span>{option.label}</span>
                                            </label>
                                        );
                                    })}
                                    <label className={`recruiterProfile__choice${later ? ' is-selected' : ''}`}>
                                        <input
                                            className="recruiterProfile__radio"
                                            type="radio"
                                            name="cooperationLater"
                                            checked={later}
                                            onChange={() => {
                                                setSaved(false);
                                                setLater(true);
                                                setFormats([]);
                                            }}
                                        />
                                        <span>Выберу позже</span>
                                    </label>
                                </div>

                                {error ? <p className="accountPage__error recruiterProfile__note" role="alert">{error}</p> : null}
                                {saved ? <p className="accountPage__ok recruiterProfile__note" role="status">Сохранено</p> : null}
                                <button
                                    type="button"
                                    className="recruiterProfile__save"
                                    onClick={handleSave}
                                    disabled={saving}
                                >
                                    {saving ? 'Сохраняем…' : 'Сохранить'}
                                </button>
                            </div>
                        ) : null}
                    </section>
                </main>
            </div>
        </div>
    );
};

export default RecruiterProfile;
