import React, { useState, useEffect, useRef } from 'react';
import { clearRegistrationDraft, clearServerSessionBeforeLogin, confirmEmail, EMAIL_CONFIRMATION_EMAIL_KEY, EMAIL_CONFIRMATION_PENDING_KEY, fetchAuthMe, isRegistrationPendingForRole, REGISTRATION_PENDING_ROLE_KEY, REGISTRATION_USERNAME_KEY, registerRecruiter, registerStudent, resendEmailConfirmation } from '../../../entities/session/index.js';
import { formatRuPhoneInput, normalizePhoneNumber } from '../../../shared/lib/phone.js';
import { isEmailTakenError, isUsernameTakenError, isValidEmail, recruiterUsername, usernameFromName, usernameWithSuffix } from '../../../shared/lib/registrationIdentity.js';
import { completeStudentRegistration } from '../../../entities/student/index.js';
import { filterCityNames } from '../../../shared/api/cities.js';
import { markStudentRegistrationCompleted } from '../../../entities/student/index.js';
import { ANALYTICS_EVENT, trackAnalyticsEvent } from '../../../shared/api/analytics.js';
import './registerForm.css';
import BackIcon from '../../../assets/icons/vectorAuth.svg';
import LogoImage from '../../../assets/logos/resume_logo_mini.png';
import EmailIcon from '../../../assets/icons/email.svg';

import { CAMPUS_OPTIONS } from '../../../shared/config/campusCities.js';

import {
    COURSE_OPTIONS,
    COURSE_API,
    CODE_LENGTH,
    MESSAGE_TIMEOUT,
    MESSAGE_LEAVE_DURATION,
    USERNAME_RETRY_LIMIT,
    MIN_AGE_YEARS,
    maxBirthDateIso,
    birthDateErrorText,
    readTakenEmails,
    rememberTakenEmail,
    markEmailConfirmationPending,
    isRateLimitedError,
    humanizeRegisterError,
} from '../lib/registerFormUtils.js';
import { EyeIcon, EyeOffIcon } from './RegisterFormIcons.jsx';
import { EmailCodeStep } from '../../auth-email-confirm/index.js';

const RegisterForm = ({ role, onBack, onSuccess }) => {
    const isStudent = role === 'student';
    // «Продолжить?» только если снова выбрали ту же роль, что в незавершённой регистрации
    const hadPendingOnOpen = isRegistrationPendingForRole(role);

    // Студент: 0 продолжение → 1 email → 2 ФИО → 3 пароль+телефон (register, логин из ФИО) → 4 код → 5 курс
    const [step, setStep] = useState(hadPendingOnOpen ? (isStudent ? 0 : 5) : 1);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [studentAccountCreated, setStudentAccountCreated] = useState(hadPendingOnOpen && isStudent);
    const [recruiterAccountCreated, setRecruiterAccountCreated] = useState(hadPendingOnOpen && !isStudent);
    const [, setEmailConfirmed] = useState(false);
    /** После 204 complete-registration кнопку блокируем (повтор шлёт письмо снова). */
    const [registrationCompleted, setRegistrationCompleted] = useState(false);
    const [emailTouched, setEmailTouched] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
    const [assignedUsername, setAssignedUsername] = useState(
        hadPendingOnOpen ? (sessionStorage.getItem(REGISTRATION_USERNAME_KEY) || '') : '',
    );
    const [pendingEmail] = useState(
        hadPendingOnOpen ? (sessionStorage.getItem(EMAIL_CONFIRMATION_EMAIL_KEY) || '') : '',
    );
    const [code, setCode] = useState(['', '', '', '']);
    const codeRowRef = useRef(null);
    const recruiterStampRef = useRef(Date.now());
    const recruiterNameKeyRef = useRef('');

    const [messageVisible, setMessageVisible] = useState(false);
    const [messageLeaving, setMessageLeaving] = useState(false);
    const [messageText, setMessageText] = useState('');
    const hideTimerRef = useRef(null);
    const removeTimerRef = useRef(null);

    const [formData, setFormData] = useState({
        email: '',
        password: '',
        passwordConfirm: '',
        firstName: '',
        lastName: '',
        middleName: '',
        noMiddleName: false,
        birthDate: '',
        phoneNumber: '',
        course: '',
        campus: '',
        companyName: '',
        city: '',
    });
    /** Справочник городов работодателя: null — загружается, [] — недоступен (тогда текстовое поле). */
    const [cityNames, setCityNames] = useState(null);

    useEffect(() => {
        trackAnalyticsEvent(ANALYTICS_EVENT.REGISTRATION_STARTED);
    }, []);

    useEffect(() => {
        if (isStudent) return undefined;
        let cancelled = false;
        filterCityNames({ skipAuthRedirect: true })
            .then((names) => {
                if (!cancelled) setCityNames(Array.isArray(names) ? names : []);
            })
            .catch(() => {
                if (!cancelled) setCityNames([]);
            });
        return () => {
            cancelled = true;
        };
    }, [isStudent]);

    const clearMessageTimers = () => {
        if (hideTimerRef.current) {
            clearTimeout(hideTimerRef.current);
            hideTimerRef.current = null;
        }
        if (removeTimerRef.current) {
            clearTimeout(removeTimerRef.current);
            removeTimerRef.current = null;
        }
    };

    const showMessage = (text) => {
        clearMessageTimers();
        setMessageText(text);
        setMessageLeaving(false);
        setMessageVisible(true);

        hideTimerRef.current = setTimeout(() => {
            setMessageLeaving(true);
            removeTimerRef.current = setTimeout(() => {
                setMessageVisible(false);
                setMessageLeaving(false);
            }, MESSAGE_LEAVE_DURATION);
        }, MESSAGE_TIMEOUT);
    };

    const clearMessage = () => {
        clearMessageTimers();
        setMessageVisible(false);
        setMessageLeaving(false);
        setMessageText('');
    };

    const setErrorAndShow = (text) => {
        setError(text);
        showMessage(text);
    };

    useEffect(() => {
        return () => clearMessageTimers();
    }, []);

    const startFresh = async () => {
        clearRegistrationDraft();
        await clearServerSessionBeforeLogin().catch(() => {});
        setStudentAccountCreated(false);
        setRecruiterAccountCreated(false);
        setEmailConfirmed(false);
        setAssignedUsername('');
        setCode(['', '', '', '']);
        setEmailTouched(false);
        setError('');
        clearMessage();
        setFormData((prev) => ({
            ...prev,
            email: '',
            password: '',
            passwordConfirm: '',
            phoneNumber: '',
            firstName: '',
            lastName: '',
            middleName: '',
            noMiddleName: false,
            birthDate: '',
            course: '',
            campus: '',
        }));
        setStep(1);
    };

    const continuePending = (emailOverride = '') => {
        const email = String(emailOverride || pendingEmail || formData.email || '').trim();
        setFormData((prev) => ({
            ...prev,
            email: email || prev.email,
        }));
        setStudentAccountCreated(isStudent);
        setRecruiterAccountCreated(!isStudent);
        setAssignedUsername(sessionStorage.getItem(REGISTRATION_USERNAME_KEY) || '');
        if (email) {
            const login = sessionStorage.getItem(REGISTRATION_USERNAME_KEY) || assignedUsername || '';
            markEmailConfirmationPending(email, login, role);
        }
        setCode(['', '', '', '']);
        setStep(isStudent ? 4 : 5);
    };

    const emailErrorText = (value = formData.email) => {
        const email = String(value || '').trim();
        if (!email) return 'Введите email';
        if (!isValidEmail(email)) return 'Введите корректный email';
        if (readTakenEmails().has(email.toLowerCase())) {
            return 'Эта почта уже используется';
        }
        return '';
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        let nextValue = type === 'checkbox' ? checked : value;

        if (name === 'phoneNumber') {
            nextValue = formatRuPhoneInput(value);
        }

        setFormData((prev) => ({
            ...prev,
            [name]: nextValue,
        }));

        if (name === 'email') {
            setEmailTouched(true);
            const trimmed = String(nextValue || '').trim();
            if (!trimmed) {
                setError('Введите email');
            } else if (!isValidEmail(trimmed)) {
                setError('Введите корректный email');
            } else if (readTakenEmails().has(trimmed.toLowerCase())) {
                setError('Эта почта уже используется');
            } else {
                setError('');
                clearMessage();
            }
            return;
        }

        if (error) setError('');
        clearMessage();
    };

    const handleEmailBlur = () => {
        setEmailTouched(true);
        const msg = emailErrorText();
        if (msg) {
            setError(msg);
            showMessage(msg);
            return;
        }
        setError('');
        clearMessage();
    };

    const registerWithFreeUsername = async (base, submit) => {
        let lastError = null;
        for (let attempt = 1; attempt <= USERNAME_RETRY_LIMIT; attempt += 1) {
            const username = usernameWithSuffix(base, attempt);
            try {
                await submit(username);
                setAssignedUsername(username);
                return username;
            } catch (err) {
                lastError = err;
                if (isRateLimitedError(err) || isEmailTakenError(err)) throw err;
                if (!isUsernameTakenError(err) || attempt === USERNAME_RETRY_LIMIT) throw err;
            }
        }
        throw lastError;
    };

    const registerStudentAndSendCode = async () => {
        const email = formData.email.trim();
        const phoneNumber = normalizePhoneNumber(formData.phoneNumber);
        if (!phoneNumber) {
            setErrorAndShow('Телефон: формат +79991234567 (ровно 11 цифр)');
            return;
        }
        if (formData.password.length < 12) {
            setErrorAndShow('Пароль должен быть не короче 12 символов');
            return;
        }
        const hasLetter = [...formData.password].some((ch) => /\p{L}/u.test(ch));
        const hasDigit = [...formData.password].some((ch) => /\d/.test(ch));
        if (!hasLetter || !hasDigit) {
            setErrorAndShow('Пароль должен содержать букву и цифру');
            return;
        }
        if (formData.password !== formData.passwordConfirm) {
            setErrorAndShow('Пароли не совпадают');
            return;
        }

        setLoading(true);
        try {
            if (!studentAccountCreated) {
                const base = usernameFromName(formData.lastName, formData.firstName);
                const username = await registerWithFreeUsername(base, (login) => registerStudent({
                    username: login,
                    password: formData.password,
                    passwordConfirm: formData.passwordConfirm,
                    firstName: formData.firstName.trim(),
                    lastName: formData.lastName.trim(),
                    middleName: formData.noMiddleName ? '' : formData.middleName.trim(),
                    email,
                    phoneNumber,
                    birthDate: formData.birthDate,
                }));
                markEmailConfirmationPending(email, username, role);
                setAssignedUsername(username);
                setStudentAccountCreated(true);
            }
            setCode(['', '', '', '']);
            setStep(4);
        } catch (err) {
            const message = humanizeRegisterError(err);
            if (isEmailTakenError(err)) {
                rememberTakenEmail(email);
                setStep(1);
            }
            setError(message);
            showMessage(message);
        } finally {
            setLoading(false);
        }
    };

    const accountPayload = (username) => ({
        username,
        password: formData.password,
        passwordConfirm: formData.passwordConfirm,
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        middleName: formData.noMiddleName ? '' : formData.middleName.trim(),
        email: formData.email.trim(),
    });

    const submitRecruiter = async () => {
        if (recruiterAccountCreated) {
            setStep(5);
            return;
        }
        setLoading(true);
        try {
            const base = recruiterUsername(
                formData.lastName,
                formData.firstName,
                recruiterStampRef.current,
            );
            const username = await registerWithFreeUsername(base, (login) => registerRecruiter({
                ...accountPayload(login),
                companyName: formData.companyName.trim(),
                city: formData.city.trim(),
            }));
            markEmailConfirmationPending(formData.email.trim(), username, role);
            setAssignedUsername(username);
            setRecruiterAccountCreated(true);
            setCode(['', '', '', '']);
            setStep(5);
        } catch (err) {
            const message = humanizeRegisterError(err);
            if (isEmailTakenError(err)) {
                rememberTakenEmail(formData.email);
                setStep(1);
            }
            setError(message);
            showMessage(message);
        } finally {
            setLoading(false);
        }
    };

    const confirmRecruiterEmail = async () => {
        const fullCode = code.join('').trim();
        if (!/^\d{4}$/.test(fullCode)) {
            setErrorAndShow('Введите код из 4 цифр');
            return;
        }
        setLoading(true);
        try {
            await confirmEmail(fullCode);
            clearRegistrationDraft();
            trackAnalyticsEvent(ANALYTICS_EVENT.REGISTRATION_COMPLETED);
            onSuccess(role, assignedUsername);
        } catch (err) {
            const message = err.message || 'Неверный код';
            setCode(['', '', '', '']);
            setError(message);
            showMessage(message);
        } finally {
            setLoading(false);
        }
    };

    const confirmStudentEmail = async () => {
        const fullCode = code.join('').trim();
        if (!/^\d{4}$/.test(fullCode)) {
            setErrorAndShow('Введите код из 4 цифр');
            return;
        }

        setLoading(true);
        try {
            await confirmEmail(fullCode);
            setEmailConfirmed(true);
            setStep(5);
        } catch (err) {
            const message = err.message || 'Неверный код';
            setCode(['', '', '', '']);
            setError(message);
            showMessage(message);
        } finally {
            setLoading(false);
        }
    };

    const saveStudentStepCourse = async () => {
        if (registrationCompleted) return;
        setLoading(true);
        try {
            await completeStudentRegistration({
                birthDate: formData.birthDate,
                course: COURSE_API[Number(formData.course)],
                city: formData.campus,
            });
            try {
                const me = await fetchAuthMe();
                markStudentRegistrationCompleted(me?.id);
            } catch {
                /* флаг только против повторного письма */
            }
            clearRegistrationDraft();
            setRegistrationCompleted(true);
            trackAnalyticsEvent(ANALYTICS_EVENT.REGISTRATION_COMPLETED);
            onSuccess(role, assignedUsername, { next: 'questionnaire' });
        } catch (err) {
            const message = err.message || 'Не удалось завершить регистрацию';
            setError(message);
            showMessage(message);
        } finally {
            setLoading(false);
        }
    };

    const handleResendCode = async () => {
        setError('');
        clearMessage();
        setLoading(true);
        try {
            await resendEmailConfirmation();
            showMessage('Код отправлен повторно');
        } catch (err) {
            const message = isRateLimitedError(err)
                ? 'Слишком много запросов. Подождите немного.'
                : (err.message || 'Не удалось отправить код');
            setError(message);
            showMessage(message);
        } finally {
            setLoading(false);
        }
    };

    const focusCodeInput = (index) => {
        const el = document.getElementById(`registerForm-code-${index}`);
        if (el) el.focus();
    };

    const handleCodeChange = (index, value) => {
        const digitsOnly = value.replace(/\D/g, '');
        const next = [...code];

        if (!digitsOnly) {
            next[index] = '';
            setCode(next);
            if (error) setError('');
            clearMessage();
            return;
        }

        let cursor = index;
        for (let i = 0; i < digitsOnly.length && cursor < CODE_LENGTH; i++) {
            next[cursor] = digitsOnly[i];
            cursor++;
        }
        setCode(next);
        if (error) setError('');
        clearMessage();

        const lastFilled = Math.min(cursor, CODE_LENGTH) - 1;
        if (lastFilled < CODE_LENGTH - 1) {
            focusCodeInput(lastFilled + 1);
        } else {
            focusCodeInput(CODE_LENGTH - 1);
        }
    };

    const handleCodeKeyDown = (index, e) => {
        if (e.key === 'Backspace') {
            e.preventDefault();
            const next = [...code];
            if (next[index]) {
                next[index] = '';
                setCode(next);
            } else if (index > 0) {
                next[index - 1] = '';
                setCode(next);
                focusCodeInput(index - 1);
            }
            if (error) setError('');
            clearMessage();
            return;
        }
        if (e.key === 'ArrowLeft' && index > 0) {
            e.preventDefault();
            focusCodeInput(index - 1);
        }
        if (e.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
            e.preventDefault();
            focusCodeInput(index + 1);
        }
        if (e.key === 'Enter') {
            e.preventDefault();
            handleNextStep();
        }
    };

    const handleCodeRowClick = () => {
        const firstEmpty = code.findIndex((d) => !d);
        const target = firstEmpty === -1 ? CODE_LENGTH - 1 : firstEmpty;
        focusCodeInput(target);
    };

    const handleCodePaste = (e) => {
        e.preventDefault();
        const pasted = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, CODE_LENGTH);
        if (!pasted) return;

        const next = ['', '', '', ''];
        for (let i = 0; i < pasted.length; i++) {
            next[i] = pasted[i];
        }
        setCode(next);
        if (error) setError('');
        clearMessage();

        const lastIndex = Math.min(pasted.length, CODE_LENGTH - 1);
        focusCodeInput(lastIndex);
    };

    const handleNextStep = () => {
        setError('');
        clearMessage();

        if (!isStudent) {
            if (step === 1) {
                setEmailTouched(true);
                const msg = emailErrorText();
                if (msg) { setErrorAndShow(msg); return; }
                setStep(2);
                return;
            }
            if (step === 2) {
                if (!formData.firstName.trim() || !formData.lastName.trim()) {
                    setErrorAndShow('Заполните имя и фамилию');
                    return;
                }
                if (!formData.noMiddleName && !formData.middleName.trim()) {
                    setErrorAndShow('Заполните отчество или отметьте галочку "Нет отчества"');
                    return;
                }
                setStep(3);
                return;
            }
            if (step === 3) {
                if (formData.password.length < 4) {
                    setErrorAndShow('Пароль должен быть не менее 4 символов');
                    return;
                }
                if (formData.password !== formData.passwordConfirm) {
                    setErrorAndShow('Пароли не совпадают');
                    return;
                }
                setStep(4);
                return;
            }
            if (step === 4) {
                if (recruiterAccountCreated) {
                    setStep(5);
                    return;
                }
                if (!formData.companyName.trim()) { setErrorAndShow('Укажите название компании'); return; }
                if (!formData.city.trim()) { setErrorAndShow('Укажите город'); return; }
                submitRecruiter();
                return;
            }
            if (step === 5) {
                confirmRecruiterEmail();
            }
            return;
        }

        if (step === 0) return;

        if (step === 1) {
            setEmailTouched(true);
            const msg = emailErrorText();
            if (msg) { setErrorAndShow(msg); return; }
            setStep(2);
            return;
        }

        if (step === 2) {
            if (!formData.firstName.trim() || !formData.lastName.trim()) {
                setErrorAndShow('Заполните имя и фамилию');
                return;
            }
            if (!formData.noMiddleName && !formData.middleName.trim()) {
                setErrorAndShow('Заполните отчество или отметьте галочку "Нет отчества"');
                return;
            }
            const birthErr = birthDateErrorText(formData.birthDate);
            if (birthErr) {
                setErrorAndShow(birthErr);
                return;
            }
            setStep(3);
            return;
        }

        if (step === 3) {
            if (studentAccountCreated) {
                setStep(4);
                return;
            }
            registerStudentAndSendCode();
            return;
        }

        if (step === 4) {
            confirmStudentEmail();
            return;
        }

        if (step === 5) {
            if (registrationCompleted) return;
            const birthErr = birthDateErrorText(formData.birthDate);
            if (birthErr) { setErrorAndShow(birthErr); return; }
            if (!formData.course) { setErrorAndShow('Выберите курс'); return; }
            if (!formData.campus) { setErrorAndShow('Выберите кампус'); return; }
            saveStudentStepCourse();
        }
    };

    const handlePrevStep = () => {
        setError('');
        clearMessage();

        if (step === 0) {
            onBack();
            return;
        }

        if (step <= 1) {
            onBack();
            return;
        }

        // С кода — назад к паролю; с пароля после создания аккаунта ФИО уже нельзя менять
        if (!isStudent && step === 5) {
            setStep(4);
            return;
        }

        if (isStudent && step === 4) {
            setStep(3);
            return;
        }

        if (isStudent && step === 3 && studentAccountCreated) {
            onBack();
            return;
        }

        setStep((prev) => prev - 1);
    };

    const emailInputClass = () => {
        const invalid = emailTouched && Boolean(emailErrorText());
        return 'registerForm__emailInput' + (invalid || (error && step === 1) ? ' registerForm__emailInput--error' : '');
    };

    const renderRecruiterCityField = () => {
        const disabled = loading || recruiterAccountCreated;
        if (cityNames === null) {
            return (
                <select name="city" value="" disabled>
                    <option value="">Загружаем города…</option>
                </select>
            );
        }
        if (cityNames.length === 0) {
            return (
                <input type="text" name="city" autoComplete="address-level2" value={formData.city} onChange={handleChange} disabled={disabled} />
            );
        }
        const current = formData.city.trim();
        const options = current && !cityNames.includes(current) ? [current, ...cityNames] : cityNames;
        return (
            <select name="city" value={current} onChange={handleChange} disabled={disabled}>
                <option value="">Выберите город</option>
                {options.map((name) => (
                    <option key={name} value={name}>{name}</option>
                ))}
            </select>
        );
    };

    const renderStepContent = () => {
        if (!isStudent) {
            switch (step) {
                case 1:
                    return (
                        <>
                            <h2 className="registerForm__heading">Регистрация</h2>
                            <p className="registerForm__subheading">
                                Введите почту для аккаунта
                            </p>
                            <div className="registerForm__emailRow">
                                <div className="registerForm__emailIcon" aria-hidden="true">
                                    <img src={EmailIcon} alt="" className="registerForm__emailIconImg" />
                                </div>
                                <input
                                    id="registerForm-email"
                                    type="email"
                                    name="email"
                                    autoComplete="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    onBlur={handleEmailBlur}
                                    placeholder="youremail@example.com"
                                    disabled={loading}
                                    className={emailInputClass()}
                                />
                            </div>
                        </>
                    );
                case 2:
                    return (
                        <>
                            <h2 className="registerForm__heading registerForm__heading--step">Шаг 1 из 3</h2>
                            <div className="registerForm__inputGroup">
                                <label>Фамилия</label>
                                <input type="text" name="lastName" value={formData.lastName} onChange={handleChange} disabled={loading} />
                            </div>
                            <div className="registerForm__inputGroup">
                                <label>Имя</label>
                                <input type="text" name="firstName" value={formData.firstName} onChange={handleChange} disabled={loading} />
                            </div>
                            <div className="registerForm__inputGroup">
                                <label>Отчество</label>
                                <input type="text" name="middleName" value={formData.middleName} onChange={handleChange} disabled={loading || formData.noMiddleName} />
                                <div className="registerForm__checkboxWrap">
                                    <input type="checkbox" id="noMiddleName" name="noMiddleName" checked={formData.noMiddleName} onChange={handleChange} disabled={loading} />
                                    <label htmlFor="noMiddleName">Нет отчества</label>
                                </div>
                            </div>
                        </>
                    );
                case 3:
                    return (
                        <>
                            <h2 className="registerForm__heading registerForm__heading--step">Шаг 2 из 3</h2>
                            <div className="registerForm__inputGroup">
                                <label>Пароль</label>
                                <div className="registerForm__inputWrap">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        name="password"
                                        className="registerForm__inputPassword"
                                        value={formData.password}
                                        onChange={handleChange}
                                        disabled={loading}
                                        autoComplete="new-password"
                                    />
                                    <button
                                        type="button"
                                        className="registerForm__passwordToggle"
                                        onClick={() => setShowPassword((v) => !v)}
                                        disabled={loading}
                                        aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                                        aria-pressed={showPassword}
                                    >
                                        {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                                    </button>
                                </div>
                            </div>
                            <div className="registerForm__inputGroup">
                                <label>Повтор пароля</label>
                                <div className="registerForm__inputWrap">
                                    <input
                                        type={showPasswordConfirm ? 'text' : 'password'}
                                        name="passwordConfirm"
                                        className="registerForm__inputPassword"
                                        value={formData.passwordConfirm}
                                        onChange={handleChange}
                                        disabled={loading}
                                        autoComplete="new-password"
                                    />
                                    <button
                                        type="button"
                                        className="registerForm__passwordToggle"
                                        onClick={() => setShowPasswordConfirm((v) => !v)}
                                        disabled={loading}
                                        aria-label={showPasswordConfirm ? 'Скрыть пароль' : 'Показать пароль'}
                                        aria-pressed={showPasswordConfirm}
                                    >
                                        {showPasswordConfirm ? <EyeOffIcon /> : <EyeIcon />}
                                    </button>
                                </div>
                            </div>
                        </>
                    );
                case 4:
                    return (
                        <>
                            <h2 className="registerForm__heading registerForm__heading--step">Шаг 3 из 3</h2>
                            <div className="registerForm__inputGroup">
                                <label>Официальное название компании</label>
                                <input type="text" name="companyName" autoComplete="organization" value={formData.companyName} onChange={handleChange} disabled={loading || recruiterAccountCreated} />
                            </div>
                            <div className="registerForm__inputGroup">
                                <label>Город</label>
                                {renderRecruiterCityField()}
                            </div>
                        </>
                    );
                case 5:
                    return (
                        <EmailCodeStep
                            email={formData.email}
                            pendingEmail={pendingEmail}
                            code={code}
                            codeRowRef={codeRowRef}
                            error={error}
                            loading={loading}
                            onCodeRowClick={handleCodeRowClick}
                            onCodeChange={handleCodeChange}
                            onCodeKeyDown={handleCodeKeyDown}
                            onCodePaste={handleCodePaste}
                        />
                    );
                default:
                    return null;
            }
        }

        if (step === 0) {
            return (
                <>
                    <h2 className="registerForm__heading">Продолжить регистрацию?</h2>
                    <p className="registerForm__subheading">
                        Найдена незавершённая регистрация
                        {pendingEmail ? ` для ${pendingEmail}` : ''}.
                        Можно ввести код из письма или начать заново с другой почтой.
                    </p>
                </>
            );
        }

        switch (step) {
            case 1:
                return (
                    <>
                        <h2 className="registerForm__heading">Регистрация</h2>
                        <p className="registerForm__subheading">
                            Введите почту для аккаунта
                        </p>
                        <div className="registerForm__emailRow">
                            <div className="registerForm__emailIcon" aria-hidden="true">
                                <img src={EmailIcon} alt="" className="registerForm__emailIconImg" />
                            </div>
                            <input
                                id="registerForm-email"
                                type="email"
                                name="email"
                                autoComplete="email"
                                value={formData.email}
                                onChange={handleChange}
                                onBlur={handleEmailBlur}
                                placeholder="youremail@example.com"
                                disabled={loading || studentAccountCreated}
                                className={emailInputClass()}
                            />
                        </div>
                    </>
                );
            case 2:
                return (
                    <>
                        <h2 className="registerForm__heading registerForm__heading--step">Шаг 1 из 2</h2>
                        <div className="registerForm__inputGroup">
                            <label>Фамилия</label>
                            <input type="text" name="lastName" value={formData.lastName} onChange={handleChange} disabled={loading} />
                        </div>
                        <div className="registerForm__inputGroup">
                            <label>Имя</label>
                            <input type="text" name="firstName" value={formData.firstName} onChange={handleChange} disabled={loading} />
                        </div>
                        <div className="registerForm__inputGroup">
                            <label>Отчество</label>
                            <input type="text" name="middleName" value={formData.middleName} onChange={handleChange} disabled={loading || formData.noMiddleName} />
                            <div className="registerForm__checkboxWrap">
                                <input type="checkbox" id="noMiddleName" name="noMiddleName" checked={formData.noMiddleName} onChange={handleChange} disabled={loading} />
                                <label htmlFor="noMiddleName">Нет отчества</label>
                            </div>
                        </div>
                        <div className="registerForm__inputGroup">
                            <label>Дата рождения</label>
                            <input
                                type="date"
                                name="birthDate"
                                value={formData.birthDate}
                                onChange={handleChange}
                                disabled={loading}
                                max={maxBirthDateIso()}
                            />
                        </div>
                    </>
                );
            case 3:
                return (
                    <>
                        <h2 className="registerForm__heading">Данные для входа</h2>
                        <p className="registerForm__subheading">
                            Логин создаётся из фамилии и имени. После «Получить код» аккаунт уже создаётся на сервере, код уходит на {formData.email || pendingEmail}.
                        </p>
                        <div className="registerForm__inputGroup">
                            <label htmlFor="registerForm-phone">Телефон</label>
                            <input
                                id="registerForm-phone"
                                type="tel"
                                name="phoneNumber"
                                autoComplete="tel"
                                inputMode="tel"
                                placeholder="+79991234567"
                                maxLength={12}
                                value={formData.phoneNumber}
                                onChange={handleChange}
                                disabled={loading || studentAccountCreated}
                            />
                        </div>
                        <div className="registerForm__inputGroup">
                            <label>Пароль</label>
                            <div className="registerForm__inputWrap">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    name="password"
                                    className="registerForm__inputPassword"
                                    value={formData.password}
                                    onChange={handleChange}
                                    disabled={loading || studentAccountCreated}
                                    autoComplete="new-password"
                                />
                                <button
                                    type="button"
                                    className="registerForm__passwordToggle"
                                    onClick={() => setShowPassword((v) => !v)}
                                    disabled={loading || studentAccountCreated}
                                    aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                                    aria-pressed={showPassword}
                                >
                                    {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                                </button>
                            </div>
                        </div>
                        <div className="registerForm__inputGroup">
                            <label>Повтор пароля</label>
                            <div className="registerForm__inputWrap">
                                <input
                                    type={showPasswordConfirm ? 'text' : 'password'}
                                    name="passwordConfirm"
                                    className="registerForm__inputPassword"
                                    value={formData.passwordConfirm}
                                    onChange={handleChange}
                                    disabled={loading || studentAccountCreated}
                                    autoComplete="new-password"
                                />
                                <button
                                    type="button"
                                    className="registerForm__passwordToggle"
                                    onClick={() => setShowPasswordConfirm((v) => !v)}
                                    disabled={loading || studentAccountCreated}
                                    aria-label={showPasswordConfirm ? 'Скрыть пароль' : 'Показать пароль'}
                                    aria-pressed={showPasswordConfirm}
                                >
                                    {showPasswordConfirm ? <EyeOffIcon /> : <EyeIcon />}
                                </button>
                            </div>
                        </div>
                    </>
                );
            case 4:
                return (
                        <EmailCodeStep
                            email={formData.email}
                            pendingEmail={pendingEmail}
                            code={code}
                            codeRowRef={codeRowRef}
                            error={error}
                            loading={loading}
                            onCodeRowClick={handleCodeRowClick}
                            onCodeChange={handleCodeChange}
                            onCodeKeyDown={handleCodeKeyDown}
                            onCodePaste={handleCodePaste}
                        />
                    );
            case 5:
                return (
                    <>
                        <h2 className="registerForm__heading registerForm__heading--step">Завершение регистрации</h2>
                        <p className="registerForm__subheading">
                            Курс и кампус сохраняются вместе с датой рождения. На почту уйдёт письмо о завершении регистрации.
                        </p>
                        <div className="registerForm__inputGroup">
                            <label>Курс</label>
                            <select
                                name="course"
                                value={formData.course}
                                onChange={handleChange}
                                disabled={loading || registrationCompleted}
                            >
                                <option value="">Выберите курс</option>
                                {COURSE_OPTIONS.map((c) => (
                                    <option key={c} value={c}>{c} курс</option>
                                ))}
                            </select>
                        </div>
                        <div className="registerForm__inputGroup">
                            <label>Кампус</label>
                            <select
                                name="campus"
                                value={formData.campus}
                                onChange={handleChange}
                                disabled={loading || registrationCompleted}
                            >
                                <option value="">Выберите кампус</option>
                                {CAMPUS_OPTIONS.map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                        </div>
                    </>
                );
            default:
                return null;
        }
    };

    const messageSlotClass =
        'registerForm__messageSlot' +
        (messageLeaving ? ' registerForm__messageSlot--leaving' : '');

    const showStepsCard = isStudent
        ? step === 2 || step === 3 || step === 5
        : step >= 2;

    const primaryLabel = () => {
        if (loading) return 'Отправка…';
        if (isStudent) {
            if (step === 0) return null;
            if (step === 4) return 'Подтвердить';
            if (step === 5) return registrationCompleted ? 'Готово' : 'Завершить';
            if (step === 3) return studentAccountCreated ? 'К коду' : 'Получить код';
            return 'Далее';
        }
        if (step === 5) return 'Подтвердить';
        if (step === 4) return recruiterAccountCreated ? 'К коду' : 'Зарегистрироваться';
        return 'Далее';
    };

    const lastNameTrim = formData.lastName.trim();
    const firstNameTrim = formData.firstName.trim();
    if (!isStudent && lastNameTrim && firstNameTrim) {
        const nameKey = `${lastNameTrim}|${firstNameTrim}`;
        if (recruiterNameKeyRef.current !== nameKey) {
            recruiterNameKeyRef.current = nameKey;
            recruiterStampRef.current = Date.now();
        }
    }
    const loginPreview = assignedUsername
        || (lastNameTrim && firstNameTrim
            ? (isStudent
                ? usernameWithSuffix(usernameFromName(formData.lastName, formData.firstName), 1)
                : recruiterUsername(formData.lastName, formData.firstName, recruiterStampRef.current))
            : '');

    return (
        <div className="registerForm__overlay">
            <div className={`registerForm__card${showStepsCard ? ' registerForm__card--steps' : ''}`}>
                <button
                    type="button"
                    className="registerForm__backBtn"
                    onClick={handlePrevStep}
                    aria-label="Назад"
                >
                    <img src={BackIcon} alt="Назад" className="registerForm__backIcon" />
                </button>

                <div className="registerForm__logoWrap">
                    <img src={LogoImage} alt="Resume Singularity" className="registerForm__logoImage" />
                </div>

                <form
                    className="registerForm__form"
                    method="post"
                    action="/registration"
                    autoComplete="on"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (step === 0) return;
                        handleNextStep();
                    }}
                >
                    {renderStepContent()}

                    {loginPreview && ((isStudent && step >= 3 && step !== 0) || (!isStudent && step >= 3)) ? (
                        <label className="registerForm__loginLabel">
                            Логин для входа
                            <input
                                className="registerForm__usernameInput"
                                type="text"
                                name="username"
                                autoComplete="username"
                                value={loginPreview}
                                readOnly
                            />
                        </label>
                    ) : null}

                    {step === 0 ? (
                        <>
                            <button
                                type="button"
                                className="registerForm__primaryBtn"
                                onClick={() => continuePending()}
                                disabled={loading}
                            >
                                Продолжить
                            </button>
                            <button
                                type="button"
                                className="registerForm__primaryBtn registerForm__primaryBtn--secondary"
                                onClick={startFresh}
                                disabled={loading}
                            >
                                Начать заново
                            </button>
                        </>
                    ) : (
                        <button
                            type="submit"
                            className="registerForm__primaryBtn"
                            disabled={loading || (isStudent && step === 5 && registrationCompleted)}
                        >
                            {primaryLabel()}
                        </button>
                    )}

                    {(isStudent && step === 4) || (!isStudent && step === 5) ? (
                        <button
                            type="button"
                            className="registerForm__primaryBtn registerForm__primaryBtn--secondary"
                            onClick={handleResendCode}
                            disabled={loading}
                        >
                            Получить новый код
                        </button>
                    ) : null}
                </form>
            </div>

            {messageVisible && messageText ? (
                <div className={messageSlotClass}>
                    <div className="registerForm__inlineMessage" role="alert">
                        {messageText}
                    </div>
                </div>
            ) : null}
        </div>
    );
};

export default RegisterForm;
