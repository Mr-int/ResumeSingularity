import React from 'react';

/**
 * Шаг подтверждения почты: пояснение и 4 поля одноразового кода.
 * Логика ввода/фокуса остаётся в RegisterForm, компонент отвечает только за разметку.
 */
const EmailCodeStep = ({
    email,
    pendingEmail,
    code,
    codeRowRef,
    error,
    loading,
    onCodeRowClick,
    onCodeChange,
    onCodeKeyDown,
    onCodePaste,
}) => (
    <>
        <h2 className="registerForm__heading">Введите код из письма</h2>
        <p className="registerForm__subheading">
            {String(email || pendingEmail || '').trim()
                ? `Отправили на почтовый ящик ${String(email || pendingEmail).trim()}, если входящих нет, проверьте спам`
                : 'Отправили код на почту. Если входящих нет, проверьте спам'}
        </p>
        <div
            className="registerForm__codeRow"
            ref={codeRowRef}
            onClick={onCodeRowClick}
        >
            {code.map((digit, index) => (
                <input
                    key={index}
                    id={`registerForm-code-${index}`}
                    type="text"
                    inputMode="numeric"
                    name="one-time-code"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => onCodeChange(index, e.target.value)}
                    onKeyDown={(e) => onCodeKeyDown(index, e)}
                    onPaste={onCodePaste}
                    onFocus={(e) => e.target.select()}
                    disabled={loading}
                    className={
                        'registerForm__codeInput' +
                        (digit ? ' registerForm__codeInput--filled' : '') +
                        (error ? ' registerForm__codeInput--error' : '')
                    }
                    autoComplete="one-time-code"
                />
            ))}
        </div>
    </>
);

export default EmailCodeStep;
