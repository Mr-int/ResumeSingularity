/**
 * Устаревшие/заглушечные методы заявок, сохранённые как часть публичного API
 * сущности. Не удалять: на них могут ссылаться внешние сценарии и проверки.
 */
export const sendStudentRequest = async () => {
    const err = new Error('Заявки временно недоступны');
    err.status = 0;
    throw err;
};

export const getRequestById = () => {
    const err = new Error('Заявки временно недоступны');
    err.status = 0;
    return Promise.reject(err);
};
