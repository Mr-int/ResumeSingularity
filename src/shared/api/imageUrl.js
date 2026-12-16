import { API_BASE_URL } from '../config/api.js';

export const getImageUrl = (imagePath) => {
    if (!imagePath) return null;

    const rawPath = String(imagePath).trim();
    if (!rawPath) return null;
    if (/^(?:https?:)?\/\//i.test(rawPath) || /^(?:data|blob):/i.test(rawPath)) return rawPath;

    const cleanPath = rawPath
        .replace(/^\/+/, '')
        .replace(/^(?:.*\/)?(?:api\/)?(?:v\d+\/)?main\/photo\//i, '');
    return `${API_BASE_URL}main/photo/${cleanPath}`;
};
