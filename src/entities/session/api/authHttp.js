/** Разбор ошибки /auth-эндпоинтов: текст сообщения сервера или статус. */
export const parseAuthError = async (response) => {
    const text = await response.text();
    let msg = text;
    try {
        msg = JSON.parse(text).message || text;
    } catch {
        /* empty */
    }
    const err = new Error(msg || `Ошибка ${response.status}`);
    err.status = response.status;
    return err;
};
