const STATE_KEY = 'resume:offline-demo-state';
const SESSION_KEY = 'resume:offline-demo-session';

const SEED_VERSION = 2;

const makeStudent = (index, firstName, lastName, speciality, course, city, skills) => ({
    id: `demo-student-${index}`,
    firstName,
    lastName,
    email: index === 1 ? 'student.demo@example.test' : `student${index}.demo@example.test`,
    username: index === 1 ? 'student.demo' : `student${index}.demo`,
    speciality,
    course: String(course),
    city,
    bio: `${firstName} ${lastName} — студент, который ищет практику и готов решать реальные задачи.`,
    skills,
    publicProfileConsent: true,
    imagePath: `demo/student-${index}.svg`,
});

const makeResponse = (index, requestId, student, status, createdAt) => ({
    id: `demo-response-${index}`,
    requestId,
    studentId: student.id,
    firstName: student.firstName,
    lastName: student.lastName,
    speciality: student.speciality,
    status,
    createdAt,
});

const demoStudents = [
    makeStudent(1, 'Анна', 'Соколова', 'Frontend-разработка', 3, 'Екатеринбург', [
        { id: 1, name: 'JavaScript' }, { id: 2, name: 'React' }, { id: 3, name: 'Figma' },
    ]),
    makeStudent(2, 'Михаил', 'Орлов', 'Backend-разработка', 4, 'Москва', [
        { id: 4, name: 'Git' }, { id: 5, name: 'Python' }, { id: 6, name: 'SQL' },
    ]),
    makeStudent(3, 'Дарья', 'Волкова', 'Дизайн', 2, 'Екатеринбург', [
        { id: 3, name: 'Figma' }, { id: 7, name: 'UX/UI' },
    ]),
    makeStudent(4, 'Иван', 'Лебедев', 'Frontend-разработка', 3, 'Санкт-Петербург', [
        { id: 1, name: 'JavaScript' }, { id: 2, name: 'React' }, { id: 4, name: 'Git' },
    ]),
    makeStudent(5, 'Мария', 'Новикова', 'Аналитика данных', 4, 'Москва', [
        { id: 6, name: 'SQL' }, { id: 8, name: 'Python' }, { id: 9, name: 'Tableau' },
    ]),
    makeStudent(6, 'Егор', 'Козлов', 'Backend-разработка', 2, 'Екатеринбург', [
        { id: 5, name: 'Python' }, { id: 6, name: 'SQL' }, { id: 4, name: 'Git' },
    ]),
    makeStudent(7, 'София', 'Морозова', 'Дизайн', 3, 'Санкт-Петербург', [
        { id: 3, name: 'Figma' }, { id: 7, name: 'UX/UI' },
    ]),
    makeStudent(8, 'Артём', 'Павлов', 'Frontend-разработка', 1, 'Москва', [
        { id: 1, name: 'JavaScript' }, { id: 2, name: 'React' },
    ]),
    makeStudent(9, 'Виктория', 'Семёнова', 'Маркетинг', 3, 'Екатеринбург', [
        { id: 10, name: 'Маркетинг' }, { id: 11, name: 'Аналитика' },
    ]),
    makeStudent(10, 'Никита', 'Фролов', 'Backend-разработка', 4, 'Санкт-Петербург', [
        { id: 5, name: 'Python' }, { id: 6, name: 'SQL' }, { id: 4, name: 'Git' },
    ]),
];

const makeRequest = (index, overrides) => ({
    id: `demo-request-${index}`,
    recruiterId: 'demo-recruiter-1',
    status: 'OPEN',
    companyId: 1,
    studentCount: 2,
    cooperationFormat: 'INTERNSHIP',
    workFormat: 'HYBRID',
    createdAt: `2026-01-${String(index + 9).padStart(2, '0')}T09:00:00`,
    specialityIds: [1],
    cityIds: [1],
    skillIds: [1, 2],
    tasks: 'Решать практические задачи вместе с наставником и продуктовой командой.',
    qualificationRequirements: 'Базовые знания по специальности, внимательность и желание учиться.',
    workConditions: 'Гибкий график, поддержка наставника и реальные задачи в команде.',
    paid: true,
    salary: 60000,
    paperwork: 'SELF_EMPLOYED',
    engagement: 'PART_TIME',
    weeklyLoad: 'H20_TO_39',
    publishedFrom: '2026-01-15T10:00:00',
    publishedTo: '2026-12-31T18:00:00',
    ...overrides,
});

const seed = {
    seedVersion: SEED_VERSION,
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
    students: demoStudents,
    recruiters: [{
        id: 'demo-recruiter-1', firstName: 'Алексей', lastName: 'Смирнов', middleName: 'Игоревич',
        companyName: 'Контур', email: 'partner.demo@example.test', phoneNumber: '+79990000001',
        telegramUsername: '@partner_demo',
        username: 'partner.demo', city: 'Екатеринбург', cooperationFormat: 'INTERNSHIP',
        bio: 'Продуктовая команда, которая помогает студентам начинать карьеру на реальных задачах.',
    }],
    specialities: [
        { id: 1, name: 'Frontend-разработка' },
        { id: 2, name: 'Дизайн' },
        { id: 3, name: 'Маркетинг' },
        { id: 4, name: 'Backend-разработка' },
        { id: 5, name: 'Аналитика данных' },
    ],
    cities: [{ id: 1, name: 'Екатеринбург' }, { id: 2, name: 'Москва' }, { id: 3, name: 'Санкт-Петербург' }],
    companies: [{ id: 1, name: 'Контур' }],
    skills: [
        { id: 1, name: 'JavaScript' },
        { id: 2, name: 'React' },
        { id: 3, name: 'Figma' },
        { id: 4, name: 'Git' },
        { id: 5, name: 'Python' },
        { id: 6, name: 'SQL' },
        { id: 7, name: 'UX/UI' },
        { id: 8, name: 'Python' },
        { id: 9, name: 'Tableau' },
        { id: 10, name: 'Маркетинг' },
        { id: 11, name: 'Аналитика' },
    ],
    projects: [{
        id: 'demo-project-1',
        title: 'Бот для записи на занятия',
        description: 'Сервис помогает студентам выбирать время и получать напоминания.',
        ownerId: 'demo-student-1',
        status: 'PUBLISHED',
    }],
    requests: [
        makeRequest(1, {
            companyName: 'Стажировка в продуктовой команде «Контур»',
            studentCount: 2,
            specialityIds: [1],
            cityIds: [1],
            tasks: 'Собрать интерфейс личного кабинета студента на React.',
            qualificationRequirements: 'HTML/CSS, JavaScript, базовый React и Git.',
            workConditions: 'Гибридный формат, наставник и реальные задачи продуктовой команды.',
            salary: 60000,
        }),
        makeRequest(2, {
            companyName: 'Frontend-разработчик в учебном портале',
            studentCount: 3,
            cooperationFormat: 'VACANCY',
            workFormat: 'REMOTE',
            specialityIds: [1],
            cityIds: [2],
            salary: 80000,
            engagement: 'FULL_TIME',
        }),
        makeRequest(3, {
            companyName: 'Дизайнер интерфейсов для мобильного приложения',
            studentCount: 1,
            cooperationFormat: 'INTERNSHIP',
            workFormat: 'HYBRID',
            specialityIds: [2],
            cityIds: [3],
            paid: false,
            salary: 0,
        }),
        makeRequest(4, {
            companyName: 'Backend-разработчик на Python',
            studentCount: 2,
            cooperationFormat: 'VACANCY',
            workFormat: 'OFFICE',
            specialityIds: [4],
            cityIds: [2],
            salary: 90000,
            engagement: 'FULL_TIME',
        }),
        makeRequest(5, {
            companyName: 'Аналитик данных в продуктовую команду',
            studentCount: 2,
            cooperationFormat: 'INTERNSHIP',
            workFormat: 'HYBRID',
            specialityIds: [5],
            cityIds: [1],
            salary: 50000,
        }),
        makeRequest(6, {
            companyName: 'Маркетолог-стажёр',
            studentCount: 1,
            cooperationFormat: 'INTERNSHIP',
            workFormat: 'REMOTE',
            specialityIds: [3],
            cityIds: [1],
            paid: false,
            salary: 0,
        }),
        makeRequest(7, {
            companyName: 'Разработчик React-приложений',
            studentCount: 4,
            cooperationFormat: 'VACANCY',
            workFormat: 'HYBRID',
            specialityIds: [1],
            cityIds: [3],
            salary: 75000,
            engagement: 'FULL_TIME',
        }),
        makeRequest(8, {
            companyName: 'Стажировка QA-инженера',
            status: 'CLOSED',
            studentCount: 1,
            cooperationFormat: 'INTERNSHIP',
            workFormat: 'OFFICE',
            specialityIds: [1],
            cityIds: [2],
            salary: 40000,
            publishedFrom: '2025-09-01T10:00:00',
            publishedTo: '2026-01-31T18:00:00',
        }),
        makeRequest(9, {
            companyName: 'Специалист по контенту',
            status: 'CLOSED',
            studentCount: 1,
            cooperationFormat: 'OTHER',
            workFormat: 'REMOTE',
            specialityIds: [3],
            cityIds: [1],
            paid: false,
            salary: 0,
            publishedFrom: '2025-10-01T10:00:00',
            publishedTo: '2026-02-15T18:00:00',
        }),
        makeRequest(10, {
            companyName: 'Черновик: Python-разработчик',
            status: 'DRAFT',
            studentCount: 2,
            cooperationFormat: 'VACANCY',
            workFormat: 'REMOTE',
            specialityIds: [4],
            cityIds: [3],
            salary: 70000,
            engagement: 'FULL_TIME',
            publishedFrom: '',
            publishedTo: '',
        }),
    ],
    responses: [
        makeResponse(1, 'demo-request-1', demoStudents[1], 'PENDING', '2026-02-01T10:15:00'),
        makeResponse(2, 'demo-request-1', demoStudents[2], 'PENDING', '2026-02-01T11:20:00'),
        makeResponse(3, 'demo-request-1', demoStudents[3], 'PENDING', '2026-02-02T09:05:00'),
        makeResponse(4, 'demo-request-1', demoStudents[4], 'PENDING', '2026-02-02T12:40:00'),
        makeResponse(5, 'demo-request-1', demoStudents[5], 'PENDING', '2026-02-03T14:10:00'),
        makeResponse(6, 'demo-request-2', demoStudents[6], 'PENDING', '2026-02-03T15:30:00'),
        makeResponse(7, 'demo-request-2', demoStudents[7], 'PENDING', '2026-02-04T10:00:00'),
        makeResponse(8, 'demo-request-3', demoStudents[8], 'PENDING', '2026-02-04T11:45:00'),
        makeResponse(9, 'demo-request-4', demoStudents[9], 'PENDING', '2026-02-05T09:30:00'),
        makeResponse(10, 'demo-request-5', demoStudents[0], 'PENDING', '2026-02-05T13:15:00'),
    ],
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
const paginate = (data, requestUrl) => {
    const url = new URL(requestUrl, window.location.origin);
    const sizeRaw = Number(url.searchParams.get('size') || 20);
    const pageRaw = Number(url.searchParams.get('page') || 0);
    const size = Number.isInteger(sizeRaw) && sizeRaw > 0 ? Math.min(sizeRaw, 100) : 20;
    const pageNumber = Number.isInteger(pageRaw) && pageRaw >= 0 ? pageRaw : 0;
    const start = pageNumber * size;
    const rows = data.slice(start, start + size);
    return {
        data: rows,
        content: rows,
        page: pageNumber,
        size,
        totalElements: data.length,
        totalPages: data.length ? Math.ceil(data.length / size) : 0,
    };
};
const datePart = (value) => {
    const match = String(value || '').match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : '';
};
const asNumber = (value) => {
    if (value == null || value === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
};
const asIdList = (value) => (
    Array.isArray(value) ? value.map((item) => String(item)) : []
);
const hasAnyNewResponse = (state, requestId) => (state.responses || []).some((response) => (
    String(response.requestId) === String(requestId)
    && (response.isNew === true || String(response.status || '').toUpperCase() === 'PENDING')
));
const requestDateValue = (request, key) => datePart(
    key === 'updatedAt'
        ? (request.updatedAt || request.lastModified || request.modifiedAt || request.createdAt || request.publishedFrom)
        : (request[key] || request.createdAt || request.publishedFrom),
);
const sortDemoRequests = (rows, sortBy, sortDirection, state) => {
    if (!sortBy) return rows;
    const direction = String(sortDirection || '').toUpperCase() === 'ASC' ? 1 : -1;
    const responseCount = (request) => (state.responses || []).filter((response) => (
        String(response.requestId) === String(request.id)
    )).length;
    return [...rows].sort((first, second) => {
        if (sortBy === 'title') {
            const firstTitle = String(first.companyName || first.requestTitle || first.title || '');
            const secondTitle = String(second.companyName || second.requestTitle || second.title || '');
            return firstTitle.localeCompare(secondTitle, 'ru') * direction;
        }
        if (sortBy === 'responsesCount') {
            return (responseCount(first) - responseCount(second)) * direction;
        }
        if (sortBy === 'updatedAt' || sortBy === 'publishedFrom') {
            return requestDateValue(first, sortBy).localeCompare(requestDateValue(second, sortBy)) * direction;
        }
        return 0;
    });
};
const matchesDemoFilter = (request, payload, state) => {
    const cityIds = asIdList(payload.cityIds);
    if (cityIds.length) {
        const itemCities = asIdList(request.cityIds);
        if (!itemCities.some((id) => cityIds.includes(id))) return false;
    }
    const specialityIds = asIdList(payload.specialityIds);
    if (specialityIds.length) {
        const itemSpecialities = asIdList(request.specialityIds);
        if (!itemSpecialities.some((id) => specialityIds.includes(id))) return false;
    }
    const companyIds = asIdList(payload.companyIds);
    if (companyIds.length && !companyIds.includes(String(request.companyId ?? ''))) return false;
    const workFormats = asIdList(payload.workFormats).map((item) => item.toUpperCase());
    if (workFormats.length && !workFormats.includes(String(request.workFormat || '').toUpperCase())) return false;

    const publishedDate = datePart(request.publishedFrom || request.createdAt);
    if (payload.publishedFrom && (!publishedDate || publishedDate < String(payload.publishedFrom))) return false;
    if (payload.publishedTo && (!publishedDate || publishedDate > String(payload.publishedTo))) return false;

    const createdDate = datePart(request.createdAt);
    if (payload.createdFrom && (!createdDate || createdDate < String(payload.createdFrom))) return false;
    if (payload.createdTo && (!createdDate || createdDate > String(payload.createdTo))) return false;

    const responseCount = (state.responses || []).filter((response) => (
        String(response.requestId) === String(request.id)
    )).length;
    const responsesFrom = asNumber(payload.responsesCountFrom);
    const responsesTo = asNumber(payload.responsesCountTo);
    if (responsesFrom != null && responseCount < responsesFrom) return false;
    if (responsesTo != null && responseCount > responsesTo) return false;

    const salary = asNumber(request.salary);
    const salaryFrom = asNumber(payload.salaryFrom);
    const salaryTo = asNumber(payload.salaryTo);
    if (salaryFrom != null && (salary == null || salary < salaryFrom)) return false;
    if (salaryTo != null && (salary == null || salary > salaryTo)) return false;

    const studentsNeeded = asNumber(request.studentCount);
    const studentsFrom = asNumber(payload.studentsNeededFrom);
    const studentsTo = asNumber(payload.studentsNeededTo);
    if (studentsFrom != null && (studentsNeeded == null || studentsNeeded < studentsFrom)) return false;
    if (studentsTo != null && (studentsNeeded == null || studentsNeeded > studentsTo)) return false;

    if (typeof payload.hasNewResponses === 'boolean') {
        const hasNew = hasAnyNewResponse(state, request.id);
        if (payload.hasNewResponses !== hasNew) return false;
    }

    return true;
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

    if (path.startsWith('main/photo/')) {
        const photoPath = decodeURIComponent(path.slice('main/photo/'.length));
        const students = data.students || [];
        const index = students.findIndex((item) => item.imagePath === photoPath);
        const student = index >= 0 ? students[index] : null;
        const initial = String(student?.firstName || 'С').trim().charAt(0).toUpperCase() || 'С';
        const colors = ['#5B8DEF', '#E98A6D', '#7C6FE8', '#48A999', '#D77DA6', '#C29B4A', '#6A9FD8', '#9B7EDE', '#D9846B', '#5FA88A'];
        const color = colors[Math.max(index, 0) % colors.length];
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320" viewBox="0 0 240 320"><rect width="240" height="320" fill="${color}"/><circle cx="120" cy="112" r="56" fill="rgba(255,255,255,0.24)"/><path d="M36 320c8-72 46-108 84-108s76 36 84 108z" fill="rgba(255,255,255,0.24)"/><text x="120" y="126" text-anchor="middle" font-family="Arial, sans-serif" font-size="64" font-weight="700" fill="#ffffff">${initial}</text></svg>`;
        return new Response(svg, {
            status: 200,
            headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' },
        });
    }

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
    if (path === 'company/filter' || path === 'company') {
        const needle = String(payload.name || '').trim().toLowerCase();
        const companies = (data.companies || []).filter((item) => (
            !needle || String(item.name || '').toLowerCase().includes(needle)
        ));
        return json(paginate(companies, requestUrl));
    }
    if (path === 'student/cardsFilter' || path === 'student/filter') return json(page(data.students, requestUrl));
    if (path === 'projects/filter') return json(page(data.projects, requestUrl));
    if (path === 'projects/demo-project-1') return json(data.projects[0]);
    if (path === 'recruitment-requests/filter') {
        const rows = (data.requests || [])
            .filter((item) => !['DELETED', 'ARCHIVED'].includes(String(item.status || '').toUpperCase()))
            .filter((item) => (payload.status ? String(item.status || '').toUpperCase() === String(payload.status).toUpperCase() : true))
            .filter((item) => matchesDemoFilter(item, payload, data));
        const sorted = sortDemoRequests(rows, payload.sortBy, payload.sortDirection, data);
        return json(paginate(sorted, requestUrl));
    }
    if (path === 'recruitment-requests/drafts' && method === 'POST') {
        const recruiter = data.recruiters.find((item) => item.id === user.id);
        const item = {
            ...payload,
            id: `demo-draft-${Date.now()}`,
            recruiterId: user.id,
            status: 'DRAFT',
            createdAt: new Date().toISOString(),
            workFormat: payload.workFormat || 'OFFICE',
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
            createdAt: new Date().toISOString(),
            workFormat: payload.workFormat || 'OFFICE',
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
            if (method === 'GET') {
                const rows = data.responses
                    .filter((row) => row.requestId === id)
                    .map((response) => {
                        const student = (data.students || []).find(
                            (item) => String(item.id) === String(response.studentId),
                        );
                        return {
                            ...response,
                            firstName: response.firstName || student?.firstName || '',
                            lastName: response.lastName || student?.lastName || '',
                            speciality: response.speciality || student?.speciality || '',
                        };
                    });
                return json(rows);
            }
            if (method === 'POST') {
                const student = (data.students || []).find((item) => String(item.id) === String(user.id));
                const response = {
                    id: `demo-response-${Date.now()}`,
                    requestId: id,
                    studentId: user.id,
                    firstName: student?.firstName || '',
                    lastName: student?.lastName || '',
                    speciality: student?.speciality || '',
                    status: 'PENDING',
                    createdAt: new Date().toISOString(),
                };
                data.responses.push(response);
                writeState(data);
                return json(response, 201);
            }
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
    const rawState = localStorage.getItem(STATE_KEY);
    let shouldSeed = !rawState;
    if (!shouldSeed) {
        try {
            const existing = JSON.parse(rawState);
            if (Number(existing?.seedVersion || 0) < SEED_VERSION) shouldSeed = true;
        } catch {
            shouldSeed = true;
        }
    }
    if (shouldSeed) writeState(clone(seed));
    const state = readState();
    const demoRecruiter = state.recruiters?.find((item) => item.id === 'demo-recruiter-1');
    const seedRecruiter = seed.recruiters[0];
    if (demoRecruiter) {
        ['firstName', 'lastName', 'middleName', 'phoneNumber', 'telegramUsername'].forEach((field) => {
            if (!demoRecruiter[field]) demoRecruiter[field] = seedRecruiter[field];
        });
    }
    if (!Array.isArray(state.companies) || state.companies.length === 0) {
        state.companies = clone(seed.companies);
    }
    const seedRequest = seed.requests[0];
    let changed = false;
    (state.requests || []).forEach((request) => {
        const isSeedRequest = String(request.id) === String(seedRequest.id);
        if (!request.createdAt) {
            request.createdAt = isSeedRequest ? seedRequest.createdAt : new Date().toISOString();
            changed = true;
        }
        if (!request.workFormat) {
            const conditions = String(request.workConditions || '').toLowerCase();
            request.workFormat = isSeedRequest
                ? seedRequest.workFormat
                : conditions.includes('удал') ? 'REMOTE' : conditions.includes('гибрид') ? 'HYBRID' : 'OFFICE';
            changed = true;
        }
        if (request.companyId == null) {
            if (isSeedRequest) {
                request.companyId = seedRequest.companyId;
            } else {
                const match = (state.companies || []).find((company) => (
                    String(company.name || '').toLowerCase() === String(request.companyName || '').toLowerCase()
                ));
                if (match) request.companyId = match.id;
            }
            changed = true;
        }
    });
    if (changed || demoRecruiter) writeState(state);
    const nativeFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
        const requestUrl = typeof input === 'string' ? input : input?.url || '';
        if (requestUrl.includes('/api/v1/')) return handleOfflineRequest(input, init);
        return nativeFetch(input, init);
    };
    window.__offlineDemo = {
        reset: () => {
            writeState(clone(seed));
            localStorage.removeItem(SESSION_KEY);
            localStorage.removeItem('recruitmentViewedResponses');
            window.location.reload();
        },
    };
}
