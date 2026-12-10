const NETWORK_ERROR = /failed to fetch|networkerror|load failed|network request failed/i;

/**
 * Преобразует внутреннюю ошибку запроса в короткий текст для пользователя.
 * Сам объект ошибки не изменяется: диагностика по-прежнему доступна в консоли.
 */
export function userFacingError(error, fallback = 'Не удалось выполнить действие') {
    if (error?.requiresAuth || error?.status === 401) {
        return 'Сессия истекла. Войдите в аккаунт и попробуйте снова.';
    }
    if (error?.status === 403) return 'Недостаточно прав для этого действия.';
    if (error?.status === 404) return 'Запрошенные данные не найдены.';
    if (error?.status === 409) return 'Не удалось выполнить действие: данные уже изменились.';
    if (error?.status === 422) return 'Проверьте заполненные поля и попробуйте снова.';
    if (error?.status === 429) return 'Слишком много попыток. Попробуйте позже.';
    if (NETWORK_ERROR.test(String(error?.message || ''))) {
        return 'Не удалось выполнить действие. Проверьте соединение и попробуйте снова.';
    }
    return fallback;
}
