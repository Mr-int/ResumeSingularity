import { getImageUrl } from '../../../shared/api/imageUrl.js';

export function projectImageSrc(image) {
    if (!image) return null;
    const normalizeImageUrl = (value) => {
        const path = String(value ?? '').trim();
        if (!path) return null;
        if (/^(?:https?:)?\/\//i.test(path) || /^(?:data|blob):/i.test(path)) return path;
        if (/^(?:.*\/)?(?:api\/)?(?:v\d+\/)?main\/photo\//i.test(path.replace(/^\/+/, ''))) {
            return getImageUrl(path);
        }
        return path.startsWith('/') ? path : getImageUrl(path);
    };

    if (typeof image === 'string') return normalizeImageUrl(image);
    if (image.imageUrl) return normalizeImageUrl(image.imageUrl);
    if (image.url) return normalizeImageUrl(image.url);
    if (image.src) return normalizeImageUrl(image.src);
    if (image.imagePath) return getImageUrl(image.imagePath);
    if (image.path) return getImageUrl(image.path);
    return null;
}

export function sortedImages(images) {
    const asArray = (value) => (Array.isArray(value) ? value : []);
    return asArray(images)
        .filter((image) => (typeof image === 'string' && image.trim()) || (image && typeof image === 'object'))
        .slice()
        .sort((a, b) => {
            const first = Number.isFinite(Number(a.sortOrder)) ? Number(a.sortOrder) : 0;
            const second = Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : 0;
            return first - second;
        });
}
