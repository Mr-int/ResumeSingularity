import { API_BASE_URL } from '../config/api.js';
import { apiClientJson } from './client.js';
import { getImageUrl } from './imageUrl.js';

// ---- Main ----
export const getMainStatus = () => apiClientJson('main/status', { method: 'GET' });

/**
 * URL для картинки через /api/v1/main/photo/{image_path}
 * (используй в <img src="...">, чтобы не возиться с blob).
 */
export const getMainPhotoUrl = (imagePath) => getImageUrl(imagePath);

/**
 * Если нужно именно скачать изображение как Blob.
 */
export const fetchMainPhotoBlob = async (imagePath) => {
    const url = getImageUrl(imagePath);
    if (!url) return null;

    const response = await fetch(url.startsWith('http') || url.startsWith('/') ? url : `${API_BASE_URL}${url}`, {
        method: 'GET',
        credentials: 'include',
    });

    if (!response.ok) {
        const err = new Error(`Не удалось загрузить изображение: ${response.status}`);
        err.status = response.status;
        throw err;
    }

    return await response.blob();
};
