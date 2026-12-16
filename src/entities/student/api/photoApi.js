import { buildApiUrl } from '../../../shared/api/client.js';
import { appPath } from '../../../shared/config/appBase.js';
import { clearLocalAuth, refreshSession } from '../../session/index.js';

const postStudentPhotoOnce = (studentId, file) => {
    const formData = new FormData();
    formData.append('avatarFile', file);
    return fetch(buildApiUrl(`student/photo/${studentId}`), {
        method: 'POST',
        credentials: 'include',
        body: formData,
    });
};

/**
 * POST /student/photo/{id} — multipart, поле avatarFile.
 * 401 → refresh + один retry (как apiClient). 403 не сбрасывает сессию.
 */
export const uploadStudentPhoto = async (studentId, file) => {
    let response = await postStudentPhotoOnce(studentId, file);

    if (response.status === 401) {
        try {
            await refreshSession();
            response = await postStudentPhotoOnce(studentId, file);
        } catch {
            // Только если refresh реально упал — сессия мертва
            clearLocalAuth();
            window.location.href = appPath('login');
            throw new Error('HTTP error! status: 401 - Unauthorized');
        }
    }

    // После refresh всё ещё 401 — не убиваем сессию (права/ACL), отдаём ошибку выше
    if (response.status === 401) {
        throw new Error('HTTP error! status: 401 - Unauthorized');
    }

    if (!response.ok) {
        const text = await response.text();
        let msg = text;
        try {
            const j = JSON.parse(text);
            msg = j.message || text;
        } catch {
            /* empty */
        }
        const err = new Error(msg || `Ошибка ${response.status}`);
        err.status = response.status;
        throw err;
    }
};
