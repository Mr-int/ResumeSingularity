import { useEffect, useState } from 'react';
import { getStudentById } from '../api/profileApi.js';
import { getStudentPhotoUrl } from './hasStudentProfilePhoto.js';

const photoUrlCache = new Map();
const pendingRequests = new Map();

const studentIdOf = (source) => {
    const raw = source?.studentId ?? source?.student?.id ?? source?.id ?? null;
    if (raw == null) return null;
    const value = String(raw).trim();
    return value || null;
};

export const loadStudentPhotoUrl = (studentId) => {
    const key = String(studentId ?? '').trim();
    if (!key) return Promise.resolve(null);
    if (photoUrlCache.has(key)) return Promise.resolve(photoUrlCache.get(key));
    if (pendingRequests.has(key)) return pendingRequests.get(key);

    const request = getStudentById(key)
        .then((student) => {
            const url = getStudentPhotoUrl(student);
            photoUrlCache.set(key, url);
            return url;
        })
        .catch(() => null)
        .finally(() => {
            pendingRequests.delete(key);
        });

    pendingRequests.set(key, request);
    return request;
};

/**
 * URL фото из самого DTO, а если его там нет — догружает карточку студента
 * по studentId через GET /student/{id} и берёт imagePath оттуда.
 */
export const useStudentPhotoUrl = (source) => {
    const directUrl = getStudentPhotoUrl(source);
    const studentId = studentIdOf(source);
    const [resolved, setResolved] = useState(() => ({
        studentId,
        url: studentId && photoUrlCache.has(studentId) ? photoUrlCache.get(studentId) : null,
    }));

    useEffect(() => {
        if (directUrl || !studentId) return undefined;

        if (photoUrlCache.has(studentId)) {
            setResolved({ studentId, url: photoUrlCache.get(studentId) });
            return undefined;
        }

        let cancelled = false;
        loadStudentPhotoUrl(studentId).then((url) => {
            if (!cancelled) setResolved({ studentId, url });
        });

        return () => {
            cancelled = true;
        };
    }, [directUrl, studentId]);

    if (directUrl) return directUrl;
    if (!studentId) return null;
    if (resolved.studentId === studentId) return resolved.url;
    return photoUrlCache.has(studentId) ? photoUrlCache.get(studentId) : null;
};
