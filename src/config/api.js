import { APP_BASE_URL } from '../utils/appBase.js';

const withTrailingSlash = (url) => (url.endsWith('/') ? url : `${url}/`);

const defaultApiBase = import.meta.env.DEV
    ? '/api/v1/'
    : `${APP_BASE_URL}api/v1/`;

export const API_BASE_URL = withTrailingSlash(
    import.meta.env.VITE_API_BASE_URL || defaultApiBase,
);

// Фото обслуживаются старым, не версионированным маршрутом /api/main/photo.
// В dev оставляем /api/v1: Vite proxy снимает этот префикс перед отправкой на API.
const photoApiBase = import.meta.env.DEV
    ? API_BASE_URL
    : withTrailingSlash(API_BASE_URL.replace(/\/v\d+\/?$/, '/'));

export const getImageUrl = (imagePath) => {
    if (!imagePath) return null;

    const rawPath = String(imagePath).trim();
    if (!rawPath) return null;
    if (/^(?:https?:)?\/\//i.test(rawPath) || /^(?:data|blob):/i.test(rawPath)) return rawPath;

    const cleanPath = rawPath
        .replace(/^\/+/, '')
        .replace(/^(?:.*\/)?(?:api\/)?(?:v\d+\/)?main\/photo\//i, '');
    return `${photoApiBase}main/photo/${cleanPath}`;
};
