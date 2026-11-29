import { useEffect, useState } from 'react';
import Header from '../components/header/Header.jsx';
import {
    changePassword,
    confirmEmail,
    fetchAuthMe,
    patchAuthAccount,
    resendEmailConfirmation,
} from '../services/authApi.js';
import './account.css';

const phoneOk = (value) => /^\+?\d{1,32}$/.test(value);

const Account = () => {
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [savedEmail, setSavedEmail] = useState('');
    const [savedPhone, setSavedPhone] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [emailVerified, setEmailVerified] = useState(true);
    const [contactError, setContactError] = useState('');
    const [contactNotice, setContactNotice] = useState('');
    const [contactSaving, setContactSaving] = useState(false);
    const [code, setCode] = useState('');
    const [codeError, setCodeError] = useState('');
    const [codeNotice, setCodeNotice] = useState('');
    const [codeSaving, setCodeSaving] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [newPasswordRepeat, setNewPasswordRepeat] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [passwordNotice, setPasswordNotice] = useState('');
    const [passwordSaving, setPasswordSaving] = useState(false);

    useEffect(() => {
        let cancelled = false;
        fetchAuthMe({ notify: false })
            .then((me) => {
                if (cancelled) return;
                const nextEmail = String(me?.email || '');
                const nextPhone = String(me?.phoneNumber || '');
                setSavedEmail(nextEmail);
                setSavedPhone(nextPhone);
                setEmail(nextEmail);
                setPhone(nextPhone);
                setEmailVerified(me?.emailVerified === true);
                setLoading(false);
            })
            .catch(() => {
                if (cancelled) return;
                setLoadError('Не удалось загрузить аккаунт.');
                setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    async function handleContacts(event) {
        event.preventDefault();
        setContactError('');
        setContactNotice('');
        const nextEmail = email.trim();
        const nextPhone = phone.trim();
        const body = {};
        if (nextEmail && nextEmail.toLowerCase() !== savedEmail.toLowerCase()) body.email = nextEmail;
        if (nextPhone && nextPhone !== savedPhone) body.phoneNumber = nextPhone;
        if (!Object.keys(body).length) {
            setContactNotice('Нечего сохранять');
            return;
        }
        if (body.phoneNumber && !phoneOk(body.phoneNumber)) {
            setContactError('Укажите телефон: необязательный + и до 32 цифр');
            return;
        }
        setContactSaving(true);
        try {
            const me = await patchAuthAccount(body);
            const storedEmail = String(me?.email || nextEmail);
            const storedPhone = String(me?.phoneNumber || nextPhone);
            setSavedEmail(storedEmail);
            setSavedPhone(storedPhone);
            setEmail(storedEmail);
            setPhone(storedPhone);
            setEmailVerified(me?.emailVerified === true);
            setContactNotice(body.email
                ? 'Почта обновлена. Введите код из письма.'
                : 'Телефон сохранён');
        } catch (err) {
            setContactError(err?.message || 'Не удалось сохранить');
        } finally {
            setContactSaving(false);
        }
    }

    async function handleCode(event) {
        event.preventDefault();
        setCodeError('');
        setCodeNotice('');
        const digits = code.trim();
        if (!/^\d{4}$/.test(digits)) {
            setCodeError('Код — 4 цифры');
            return;
        }
        setCodeSaving(true);
        try {
            await confirmEmail(digits);
            setEmailVerified(true);
            setCode('');
            setCodeNotice('Почта подтверждена');
        } catch (err) {
            setCodeError(err?.message || 'Не удалось подтвердить почту');
        } finally {
            setCodeSaving(false);
        }
    }

    async function handleResend() {
        setCodeError('');
        setCodeNotice('');
        setCodeSaving(true);
        try {
            await resendEmailConfirmation();
            setCodeNotice('Код отправлен ещё раз');
        } catch (err) {
            setCodeError(err?.message || 'Не удалось отправить код');
        } finally {
            setCodeSaving(false);
        }
    }

    async function handlePassword(event) {
        event.preventDefault();
        setPasswordError('');
        setPasswordNotice('');
        if (!currentPassword || !newPassword) {
            setPasswordError('Заполните текущий и новый пароль');
            return;
        }
        if (newPassword !== newPasswordRepeat) {
            setPasswordError('Новый пароль и повтор не совпадают');
            return;
        }
        setPasswordSaving(true);
        try {
            await changePassword(currentPassword, newPassword);
            setCurrentPassword('');
            setNewPassword('');
            setNewPasswordRepeat('');
            setPasswordNotice('Пароль изменён');
        } catch (err) {
            setPasswordError(err?.message || 'Не удалось сменить пароль');
        } finally {
            setPasswordSaving(false);
        }
    }

    return (
        <div className="accountPage">
            <Header />
            <main className="accountPage__main">
                <h1 className="accountPage__title">Аккаунт</h1>
                <p className="accountPage__lead">Почта и телефон учётной записи. Анкета отсюда не меняется.</p>
                {loading ? <p className="accountPage__note">Загрузка…</p> : null}
                {loadError ? <p className="accountPage__error" role="alert">{loadError}</p> : null}

                {!loading && !loadError ? (
                    <>
                        <form className="accountPage__card" onSubmit={handleContacts}>
                            <h2 className="accountPage__cardTitle">Почта и телефон</h2>
                            {contactNotice ? <p className="accountPage__ok" role="status">{contactNotice}</p> : null}
                            {contactError ? <p className="accountPage__error" role="alert">{contactError}</p> : null}
                            <label className="accountPage__label" htmlFor="account-email">Почта</label>
                            <input
                                id="account-email"
                                className="accountPage__input"
                                type="email"
                                autoComplete="email"
                                value={email}
                                disabled={contactSaving}
                                onChange={(event) => setEmail(event.target.value)}
                            />
                            <label className="accountPage__label" htmlFor="account-phone">Телефон</label>
                            <input
                                id="account-phone"
                                className="accountPage__input"
                                type="tel"
                                autoComplete="tel"
                                inputMode="tel"
                                value={phone}
                                disabled={contactSaving}
                                onChange={(event) => setPhone(event.target.value)}
                            />
                            <button type="submit" className="accountPage__btn" disabled={contactSaving}>
                                {contactSaving ? 'Сохранение…' : 'Сохранить'}
                            </button>
                        </form>

                        {!emailVerified ? (
                            <form className="accountPage__card" onSubmit={handleCode}>
                                <h2 className="accountPage__cardTitle">Код из письма</h2>
                                <p className="accountPage__note">
                                    {savedEmail
                                        ? `Отправили код на ${savedEmail}.`
                                        : 'Сначала укажите почту.'}
                                </p>
                                {codeNotice ? <p className="accountPage__ok" role="status">{codeNotice}</p> : null}
                                {codeError ? <p className="accountPage__error" role="alert">{codeError}</p> : null}
                                <label className="accountPage__label" htmlFor="account-code">Код</label>
                                <input
                                    id="account-code"
                                    className="accountPage__input"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    maxLength={4}
                                    value={code}
                                    disabled={codeSaving || !savedEmail}
                                    onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 4))}
                                />
                                <div className="accountPage__actions">
                                    <button type="submit" className="accountPage__btn" disabled={codeSaving || !savedEmail}>
                                        {codeSaving ? 'Проверка…' : 'Подтвердить'}
                                    </button>
                                    <button
                                        type="button"
                                        className="accountPage__btn accountPage__btn--ghost"
                                        disabled={codeSaving || !savedEmail}
                                        onClick={handleResend}
                                    >
                                        Отправить ещё раз
                                    </button>
                                </div>
                            </form>
                        ) : null}

                        <form className="accountPage__card" onSubmit={handlePassword}>
                            <h2 className="accountPage__cardTitle">Пароль</h2>
                            {passwordNotice ? <p className="accountPage__ok" role="status">{passwordNotice}</p> : null}
                            {passwordError ? <p className="accountPage__error" role="alert">{passwordError}</p> : null}
                            <label className="accountPage__label" htmlFor="account-current-password">Текущий пароль</label>
                            <input
                                id="account-current-password"
                                className="accountPage__input"
                                type="password"
                                autoComplete="current-password"
                                value={currentPassword}
                                disabled={passwordSaving}
                                onChange={(event) => setCurrentPassword(event.target.value)}
                            />
                            <label className="accountPage__label" htmlFor="account-new-password">Новый пароль</label>
                            <input
                                id="account-new-password"
                                className="accountPage__input"
                                type="password"
                                autoComplete="new-password"
                                value={newPassword}
                                disabled={passwordSaving}
                                onChange={(event) => setNewPassword(event.target.value)}
                            />
                            <label className="accountPage__label" htmlFor="account-new-password-repeat">Повтор нового пароля</label>
                            <input
                                id="account-new-password-repeat"
                                className="accountPage__input"
                                type="password"
                                autoComplete="new-password"
                                value={newPasswordRepeat}
                                disabled={passwordSaving}
                                onChange={(event) => setNewPasswordRepeat(event.target.value)}
                            />
                            <button type="submit" className="accountPage__btn" disabled={passwordSaving}>
                                {passwordSaving ? 'Сохранение…' : 'Сменить пароль'}
                            </button>
                        </form>
                    </>
                ) : null}
            </main>
        </div>
    );
};

export default Account;
