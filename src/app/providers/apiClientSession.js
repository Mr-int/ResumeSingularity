import { configureApiClient } from '../../shared/api/client.js';
import { clearLocalAuth, refreshSession } from '../../entities/session/index.js';

/**
 * Связывает shared/api/client с сессией из entities/session на уровне app.
 * Сам клиент не импортирует сущности, чтобы соблюдать направление слоёв.
 */
export const setupApiClientSession = () => {
    configureApiClient({
        refreshSession,
        onUnauthorized: () => {
            clearLocalAuth();
            sessionStorage.setItem('showLoginAfter403', 'true');
        },
    });
};
