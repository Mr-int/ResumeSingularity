const STATE_KEY = 'resume:offline-demo-state';
const SESSION_KEY = 'resume:offline-demo-session';

const seed = {
    users: {
        'student.demo': {
            password: 'demo12345', role: 'STUDENT', id: 'demo-student-1',
            email: 'student.demo@example.test', username: 'student.demo',
        },
        'partner.demo': {
            password: 'demo12345', role: 'RECRUITER', id: 'demo-recruiter-1',
            email: 'partner.demo@example.test', username: 'partner.demo',
        },
    },
    students: [{
        id: 'demo-student-1', firstName: 'Анна', lastName: 'Соколова',
        email: 'student.demo@example.test', username: 'student.demo',
        speciality: 'Frontend-разработка', course: '3', city: 'Екатеринбург',
        bio: 'Создаю понятные интерфейсы и люблю превращать сложные задачи в аккуратные продукты.',
        skills: [{ id: 1, name: 'JavaScript' }, { id: 2, name: 'React' }, { id: 3, name: 'Figma' }],
        publicProfileConsent: true, imagePath: 'demo/student.svg',
    }],
    recruiters: [{
        id: 'demo-recruiter-1', firstName: 'Алексей', lastName: 'Смирнов', middleName: 'Игоревич',
        companyName: 'Контур', email: 'partner.demo@example.test', phoneNumber: '+79990000001',
        telegramUsername: '@partner_demo',
        username: 'partner.demo', city: 'Екатеринбург', cooperationFormat: 'INTERNSHIP',
        bio: 'Продуктовая команда, которая помогает студентам начинать карьеру на реальных задачах.',
    }],
    specialities: [{ id: 1, name: 'Frontend-разработка' }, { id: 2, name: 'Дизайн' }, { id: 3, name: 'Маркетинг' }],
    cities: [{ id: 1, name: 'Екатеринбург' }, { id: 2, name: 'Москва' }, { id: 3, name: 'Санкт-Петербург' }],
    skills: [{ id: 1, name: 'JavaScript' }, { id: 2, name: 'React' }, { id: 3, name: 'Figma' }, { id: 4, name: 'Git' }],
    projects: [{ id: 'demo-project-1', title: 'Бот для записи на занятия', description: 'Сервис помогает студентам выбирать время и получать напоминания.', ownerId: 'demo-student-1', status: 'PUBLISHED' }],
    requests: [{
        id: 'demo-request-1', recruiterId: 'demo-recruiter-1', status: 'OPEN',
        companyName: 'Стажировка в продуктовой команде «Контур»', studentCount: 2,
        cooperationFormat: 'INTERNSHIP', specialityIds: [1], cityIds: [1], skillIds: [1, 2],
        tasks: 'Собрать интерфейс личного кабинета студента на React.',
        qualificationRequirements: 'HTML/CSS, JavaScript, базовый React и Git.',
        workConditions: 'Гибридный формат, наставник и реальные задачи продуктовой команды.',
        paid: true, salary: 60000, paperwork: 'SELF_EMPLOYED', engagement: 'PART_TIME', weeklyLoad: 'H20_TO_39',
        publishedFrom: '2026-01-15T10:00:00', publishedTo: '2026-12-31T18:00:00',
    }],
    responses: [{ id: 'demo-response-1', requestId: 'demo-request-1', studentId: 'demo-student-1', status: 'PENDING' }],
};

const clone = (value) => JSON.parse(JSON.stringify(value));
const readState = () => {
    try { return JSON.parse(localStorage.getItem(STATE_KEY)) || clone(seed); } catch { return clone(seed); }
};
const writeState = (state) => localStorage.setItem(STATE_KEY, JSON.stringify(state));
const json = (body, status = 200) => new Response(JSON.stringify(body), {
    status: status === 204 ? 200 : status,
    headers: { 'Content-Type': 'application/json' },
});
const bodyOf = async (init) => {
    try { return init?.body ? JSON.parse(init.body) : {}; } catch { return {}; }
};
const currentUser = (state) => state.users[localStorage.getItem(SESSION_KEY)] || null;
const page = (data, requestUrl) => {
    const url = new URL(requestUrl, window.location.origin);
    const size = Number(url.searchParams.get('size') || 20);
    const pageNumber = Number(url.searchParams.get('page') || 0);
    return { data, content: data, page: pageNumber, size, totalElements: data.length, totalPages: data.length ? 1 : 0 };
};

async function handleOfflineRequest(input, init = {}) {
    const requestUrl = typeof input === 'string' ? input : input.url;
    const url = new URL(requestUrl, window.location.origin);
    const path = url.pathname.replace(/^\/api\/v1\/?/, '').replace(/^\/+/, '');
    const method = init.method || (typeof input === 'object' ? input.method : 'GET') || 'GET';
    const data = readState();
    const payload = await bodyOf(init);

    if (path === 'auth/login' && method === 'POST') {
        const user = data.users[String(payload.username || '').trim()];
        if (!user || user.password !== payload.password) return json({ message: 'Неверный логин или пароль' }, 401);
        localStorage.setItem(SESSION_KEY, user.username);
        return json({}, 204);
    }
    if (path === 'auth/me' && method === 'GET') {
        const user = currentUser(data);
        if (!user) return json({}, 401);
        return json({ ...user, emailVerified: true, accountStatus: 'APPROVED' });
    }
    if (path === 'auth/logout') { localStorage.removeItem(SESSION_KEY); return json({}, 204); }
    if (path === 'auth/refresh' || path === 'auth/admin/refresh') return json({}, 204);

    const user = currentUser(data);
    if (!user) return json({ message: 'Требуется вход' }, 401);
    if (path === 'student/me') {
        if (String(user.role).toUpperCase() !== 'STUDENT') return json({ message: 'Нет профиля студента' }, 403);
        const student = data.students.find((item) => item.id === user.id);
        return student ? json(student) : json({ message: 'Профиль студента не найден' }, 404);
    }
    if (path === 'recruiter/me') {
        if (String(user.role).toUpperCase() !== 'RECRUITER') return json({ message: 'Нет профиля партнёра' }, 403);
        const recruiter = data.recruiters.find((item) => item.id === user.id);
        return recruiter ? json(recruiter) : json({ message: 'Профиль партнёра не найден' }, 404);
    }
    if (path === 'speciality/filter' || path === 'speciality') return json(page(data.specialities, requestUrl));
    if (path === 'skill/filter') return json(page(data.skills, requestUrl));
    if (path === 'city/filter') return json(page(data.cities, requestUrl));
    if (path === 'student/cardsFilter' || path === 'student/filter') return json(page(data.students, requestUrl));
    if (path === 'projects/filter') return json(page(data.projects, requestUrl));
    if (path === 'projects/demo-project-1') return json(data.projects[0]);
    if (path === 'recruitment-requests/filter') {
        const requests = payload.status
            ? data.requests.filter((item) => item.status === payload.status)
            : data.requests;
        return json(page(requests, requestUrl));
    }
    if (path === 'recruitment-requests/drafts' && method === 'POST') {
        const recruiter = data.recruiters.find((item) => item.id === user.id);
        const item = {
            ...payload,
            id: `demo-draft-${Date.now()}`,
            recruiterId: user.id,
            status: 'DRAFT',
            companyName: recruiter?.companyName || payload.companyName || null,
        };
        data.requests.push(item); writeState(data); return json(item, 201);
    }
    if (path === 'recruitment-requests' && method === 'POST') {
        const recruiter = data.recruiters.find((item) => item.id === user.id);
        const item = {
            ...payload,
            id: `demo-request-${Date.now()}`,
            recruiterId: user.id,
            status: 'OPEN',
            companyName: recruiter?.companyName || payload.companyName || null,
        };
        data.requests.push(item); writeState(data); return json(item, 201);
    }
    const requestMatch = path.match(/^recruitment-requests\/([^/]+)(?:\/(.*))?$/);
    if (requestMatch) {
        const [, id, action] = requestMatch;
        let item = data.requests.find((row) => String(row.id) === id);
        if (!item && action !== 'responses') return json({ message: 'Заявка не найдена' }, 404);
        if (action === 'responses') {
            if (method === 'GET') return json(data.responses.filter((row) => row.requestId === id));
            if (method === 'POST') { const response = { id: `demo-response-${Date.now()}`, requestId: id, studentId: user.id, status: 'PENDING' }; data.responses.push(response); writeState(data); return json(response, 201); }
        }
        if (action === 'publish' || action === 'close') { item.status = action === 'publish' ? 'OPEN' : 'CLOSED'; writeState(data); return json(item); }
        if (action === 'delete') { item.status = 'DELETED'; writeState(data); return json({}, 204); }
        if (method === 'PUT') { item = Object.assign(item, payload); writeState(data); return json(item); }
        return json(item);
    }
    if (path.startsWith('student/') || path.startsWith('recruiter/')) {
        const [kind, id] = path.split('/');
        return json((kind === 'student' ? data.students : data.recruiters).find((row) => String(row.id) === id) || {});
    }
    if (path.startsWith('portfolio/') || path.startsWith('experience/') || path.startsWith('institution/') || path.startsWith('education/')) return json({});
    if (path.includes('/filter')) return json(page([], requestUrl));
    return json({}, 200);
}

export function installOfflineDemo() {
    if (!import.meta.env.DEV || import.meta.env.MODE !== 'demo') return;
    if (!localStorage.getItem(STATE_KEY)) writeState(clone(seed));
    const state = readState();
    const demoRecruiter = state.recruiters?.find((item) => item.id === 'demo-recruiter-1');
    const seedRecruiter = seed.recruiters[0];
    if (demoRecruiter) {
        ['firstName', 'lastName', 'middleName', 'phoneNumber', 'telegramUsername'].forEach((field) => {
            if (!demoRecruiter[field]) demoRecruiter[field] = seedRecruiter[field];
        });
        writeState(state);
    }
    const nativeFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
        const requestUrl = typeof input === 'string' ? input : input?.url || '';
        if (requestUrl.includes('/api/v1/')) return handleOfflineRequest(input, init);
        return nativeFetch(input, init);
    };
    window.__offlineDemo = { reset: () => { writeState(clone(seed)); localStorage.removeItem(SESSION_KEY); window.location.reload(); } };
}
