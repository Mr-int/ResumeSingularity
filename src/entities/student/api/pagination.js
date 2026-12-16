export const withPageQuery = (endpoint, pageable = { page: 0, size: 100 }) => {
    const page = typeof pageable.page === 'number' ? pageable.page : 0;
    const size = typeof pageable.size === 'number' ? pageable.size : 100;
    return `${endpoint}?page=${page}&size=${size}`;
};

export const pageItems = (resp) => {
    if (Array.isArray(resp?.data)) return resp.data;
    if (Array.isArray(resp?.content)) return resp.content;
    if (Array.isArray(resp?.skills)) return resp.skills;
    if (Array.isArray(resp?.items)) return resp.items;
    if (Array.isArray(resp?.results)) return resp.results;
    if (Array.isArray(resp)) return resp;
    return [];
};

export const toPageResponse = (resp, pageable) => {
    const page = typeof pageable?.page === 'number' ? pageable.page : 0;
    const size = typeof pageable?.size === 'number' ? pageable.size : 100;
    return {
        data: pageItems(resp),
        page: typeof resp?.page === 'number' ? resp.page : page,
        size: typeof resp?.size === 'number' ? resp.size : size,
        totalElements: typeof resp?.totalElements === 'number' ? resp.totalElements : 0,
        totalPages: typeof resp?.totalPages === 'number' ? resp.totalPages : 0,
    };
};
