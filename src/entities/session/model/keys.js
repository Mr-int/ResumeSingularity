export const AUTH_FLAG_KEY = 'isAuthenticated';
/** Пока студент не подтвердил почту, /registration не должен сбрасывать его из‑за cookie. */
export const EMAIL_CONFIRMATION_PENDING_KEY = 'resume:email-confirmation-pending';
export const EMAIL_CONFIRMATION_EMAIL_KEY = 'resume:email-confirmation-email';
export const REGISTRATION_USERNAME_KEY = 'resume:registration-username';
export const REGISTRATION_TEMP_PASSWORD_KEY = 'resume:registration-temp-password';
/** Роль незавершённой регистрации: student | recruiter — спрашивать «продолжить?» только при повторном выборе той же. */
export const REGISTRATION_PENDING_ROLE_KEY = 'resume:registration-pending-role';
/** Логин с последнего входа — для UI чатов (сравнение с authorUsername). */
export const AUTH_USERNAME_KEY = 'resumeAuthUsername';
/** Роль из GET /auth/me — ADMIN | STUDENT | RECRUITER | … */
export const AUTH_ROLE_KEY = 'resumeAuthRole';
/** UUID пользователя из GET /auth/me */
export const AUTH_USER_ID_KEY = 'resumeAuthUserId';
/** accountStatus: PENDING_APPROVAL | APPROVED | REJECTED */
export const AUTH_ACCOUNT_STATUS_KEY = 'resumeAuthAccountStatus';
/** emailVerified из GET /auth/me */
export const AUTH_EMAIL_VERIFIED_KEY = 'resumeAuthEmailVerified';

/** Кастомное событие об изменении состояния авторизации в этой вкладке. */
export const AUTH_CHANGE_EVENT = 'resume:auth-change';
