import { apiClientJson } from '../../../shared/api/client.js';
import { pageItems, withPageQuery } from './pagination.js';

export const getPortfolioByStudentId = async (studentId) => {
    try {
        const data = await apiClientJson(withPageQuery('portfolio/filter'), {
            method: 'POST',
            body: JSON.stringify({ studentId }),
        });
        return pageItems(data);
    } catch {
        return [];
    }
};

export const getPortfolioById = (id) => apiClientJson(`portfolio/${id}`, { method: 'GET' });

/** POST /portfolio — студент только на свою карточку. */
export const createPortfolio = (body) =>
    apiClientJson('portfolio', {
        method: 'POST',
        body: JSON.stringify(body),
    });

export const updatePortfolio = (id, body) =>
    apiClientJson(`portfolio/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
    });

export const deletePortfolio = (id) =>
    apiClientJson(`portfolio/${id}`, { method: 'DELETE' });
