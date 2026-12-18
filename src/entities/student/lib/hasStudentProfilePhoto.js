import { getImageUrl } from '../../../shared/api/imageUrl.js';

const PHOTO_KEYS = [
    'imagePath',
    'photoPath',
    'avatarPath',
    'photoUrl',
    'imageUrl',
    'avatarUrl',
    'image',
    'photo',
    'avatar',
    'studentImagePath',
    'studentPhotoPath',
    'studentPhotoUrl',
    'studentImageUrl',
    'studentPhoto',
    'studentImage',
];

const NESTED_KEYS = ['student', 'studentCard', 'studentProfile', 'card', 'profile', 'user'];

const nestedPhotoValue = (value) => {
    if (!value || typeof value !== 'object') return null;
    return value.imagePath
        || value.photoPath
        || value.avatarPath
        || value.photoUrl
        || value.imageUrl
        || value.avatarUrl
        || value.url
        || value.path
        || null;
};

/** Достаёт путь/URL фото из любого DTO студента или отклика. */
export function getStudentPhotoPath(student) {
    if (!student || typeof student !== 'object') return null;

    for (const key of PHOTO_KEYS) {
        const raw = student[key];
        if (typeof raw === 'string') {
            const value = raw.trim();
            if (value) return value;
        } else if (raw && typeof raw === 'object') {
            const nested = nestedPhotoValue(raw);
            if (nested) return nested;
        }
    }

    for (const key of NESTED_KEYS) {
        const nestedSource = student[key];
        if (nestedSource && typeof nestedSource === 'object') {
            const nested = getStudentPhotoPath(nestedSource);
            if (nested) return nested;
        }
    }

    return null;
}

const isPlaceholderPhoto = (value) => (
    typeof value === 'string' && value.trim().startsWith('data:image/svg+xml')
);

export function hasStudentProfilePhoto(student) {
    const raw = getStudentPhotoPath(student);
    if (raw == null) return false;
    if (isPlaceholderPhoto(raw)) return false;
    return true;
}

/** Готовый URL фото для <img> или null, если фото нет. */
export function getStudentPhotoUrl(student) {
    const raw = getStudentPhotoPath(student);
    if (!raw || isPlaceholderPhoto(raw)) return null;
    return getImageUrl(raw);
}
