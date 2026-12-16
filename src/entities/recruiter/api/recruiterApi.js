import { apiClientJson, buildApiUrl } from '../../../shared/api/client.js';
import { appPath } from '../../../shared/config/appBase.js';
import { clearLocalAuth, refreshSession } from '../../session/index.js';

export const getRecruiterById = (id) => apiClientJson(`recruiter/${id}`, { method: 'GET' });

export const getRecruiterMe = () =>
    apiClientJson('recruiter/me', {
        method: 'GET',
        skipSessionClearOn403: true,
        skipAuthRedirect: true,
        debugScenario: 'recruiterMe.load',
        debugStage: 'card.load',
    });

/** PATCH /recruiter/{id} — частичное обновление профиля рекрутера */
export const patchRecruiter = (recruiterId, body) =>
    apiClientJson(`recruiter/${recruiterId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
    });

const postRecruiterPhotoOnce = (recruiterId, file) => {
    const formData = new FormData();
    formData.append('avatarFile', file);
    return fetch(buildApiUrl(`recruiter/photo/${recruiterId}`), {
        method: 'POST',
        credentials: 'include',
        body: formData,
    });
};

/** POST /recruiter/photo/{id} — multipart, поле avatarFile. */
export const uploadRecruiterPhoto = async (recruiterId, file) => {
    let response = await postRecruiterPhotoOnce(recruiterId, file);
    if (response.status === 401) {
        try {
            await refreshSession();
            response = await postRecruiterPhotoOnce(recruiterId, file);
        } catch {
            clearLocalAuth();
            window.location.href = appPath('login');
            throw new Error('HTTP error! status: 401 - Unauthorized');
        }
    }
    if (response.status === 401) {
        throw new Error('HTTP error! status: 401 - Unauthorized');
    }
    if (!response.ok) {
        const text = await response.text();
        let msg = text;
        try {
            const parsed = JSON.parse(text);
            msg = parsed.message || text;
        } catch {
            /* empty */
        }
        const err = new Error(msg || `Ошибка ${response.status}`);
        err.status = response.status;
        throw err;
    }
};

/**
 * POST /recruiter — заявка работодателя (Recruiter Lead), отдельный процесс
 * от заявок на подбор студентов (Recruitment Requests).
 * Сохранена как часть существующего API-контракта.
 */
export const createRecruiterRequest = async (recruiterData) => {
    const data = await apiClientJson('recruiter', {
        method: 'POST',
        body: JSON.stringify(recruiterData)
    });
    return data;
};
