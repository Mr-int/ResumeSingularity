import { apiClientJson } from '../../../shared/api/client.js';

/** GET /student/{id} — карточка студента. */
export const getStudentById = (id) => apiClientJson(`student/${id}`, { method: 'GET' });

/**
 * GET /student/me — своя карточка.
 * Пробы роли: 403/401 на «чужом» /me не должны выкидывать из аккаунта
 * (хедер/настройки/чаты по очереди дергают student и recruiter).
 */
export const getStudentMe = () =>
    apiClientJson('student/me', {
        method: 'GET',
        skipSessionClearOn403: true,
        skipAuthRedirect: true,
        debugScenario: 'studentMe.load',
        debugStage: 'card.load',
    });

/** PATCH /student/me — своя карточка после саморегистрации. */
export const patchStudentMe = (body) =>
    apiClientJson('student/me', {
        method: 'PATCH',
        body: JSON.stringify(body),
    });

/**
 * POST /student/me/complete-registration
 * Письмо «Регистрация завершена». Статус остаётся PENDING_APPROVAL.
 * Тело: birthDate (yyyy-MM-dd), course (FIRST…FIFTH), city.
 */
export const completeStudentRegistration = (body) =>
    apiClientJson('student/me/complete-registration', {
        method: 'POST',
        body: JSON.stringify(body),
    });

/**
 * POST /student/me/submit-for-review — без тела.
 * Письмо «Анкета отправлена». Статус не меняется.
 */
export const submitStudentForReview = () =>
    apiClientJson('student/me/submit-for-review', {
        method: 'POST',
    });

/** GET /profile/communication-readiness */
export const getCommunicationReadiness = (opts = {}) =>
    apiClientJson('profile/communication-readiness', {
        method: 'GET',
        ...opts,
    });

/** GET /student/me/versions — версии анкеты для статуса модерации. */
export const getStudentProfileVersions = (opts = {}) =>
    apiClientJson('student/me/versions', {
        method: 'GET',
        ...opts,
    });

/**
 * POST /student/me/revert-draft — откат черновика в окне draftGraceEndsAt.
 * Ответ 204.
 */
export const revertStudentDraft = () =>
    apiClientJson('student/me/revert-draft', {
        method: 'POST',
    });

/** PATCH /student/{id} — частичное обновление профиля студента (ADMIN). */
export const patchStudent = (studentId, body) =>
    apiClientJson(`student/${studentId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
    });
