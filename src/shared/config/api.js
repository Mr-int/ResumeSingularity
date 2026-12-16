import { APP_BASE_URL } from './appBase.js';

const withTrailingSlash = (url) => (url.endsWith('/') ? url : `${url}/`);

const defaultApiBase = import.meta.env.DEV
    ? '/api/v1/'
    : `${APP_BASE_URL}api/v1/`;

export const API_BASE_URL = withTrailingSlash(
    import.meta.env.VITE_API_BASE_URL || defaultApiBase,
);
