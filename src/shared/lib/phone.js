/**
 * РФ мобильный: ровно 11 цифр, начинается с 7 → `+7XXXXXXXXXX` (12 символов).
 * Принимает ввод 8999… / 999… / +7999…
 */
export const normalizePhoneNumber = (value) => {
    let digits = String(value || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('8') && digits.length === 11) {
        digits = `7${digits.slice(1)}`;
    }
    if (digits.length === 10 && digits.startsWith('9')) {
        digits = `7${digits}`;
    }
    if (digits.length !== 11 || !digits.startsWith('7')) return '';
    return `+${digits}`;
};

/** Маска ввода: не больше 11 цифр, всегда с префиксом +7. */
export const formatRuPhoneInput = (value) => {
    let digits = String(value || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('8')) {
        digits = `7${digits.slice(1)}`;
    }
    if (!digits.startsWith('7')) {
        digits = `7${digits}`;
    }
    digits = digits.slice(0, 11);
    return `+${digits}`;
};
