import { logoutServer } from '../../../entities/session/index.js';

/** Выход из аккаунта и переход на главную (seed-поведение Header/Settings). */
export const logoutAndNavigate = async (navigate) => {
    try {
        await logoutServer();
    } finally {
        navigate('/', { replace: true });
    }
};
