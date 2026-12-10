/**
 * Чистые преобразования формы заявки 1.0.9.
 * Здесь нет Vite-конфигурации и браузерных API — модуль можно проверять в Node.
 */

const asArray = (value) => (Array.isArray(value) ? value : []);

const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

export function fromApiDateTime(value) {
    if (!value) return '';
    const text = String(value);
    if (!LOCAL_DATE_TIME.test(text)) return '';
    return text.slice(0, 16);
}

export function toApiDateTime(value) {
    if (value == null) return null;
    const text = String(value).trim();
    if (!text) return null;
    if (!LOCAL_DATE_TIME.test(text)) return null;

    // datetime-local хранит локальное время без зоны — не преобразуем его в UTC,
    // чтобы сервер получил те же часы, которые выбрал пользователь.
    const withSeconds = text.length === 16 ? `${text}:00` : text.slice(0, 19);
    const date = new Date(withSeconds);
    if (Number.isNaN(date.getTime())) return null;
    return withSeconds;
}

const idsFrom = (value) =>
    asArray(value)
        .map((item) => (item && typeof item === 'object' ? item.id : item))
        .map(Number)
        .filter((id) => Number.isInteger(id) && id > 0);

const optionalText = (value) => String(value ?? '').trim() || null;

/** Значение для input[type=datetime-local] в локальном часовом поясе. */
export function nowLocalDateTime(date = new Date()) {
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Оставлено для совместимости со старыми импортами; «Сейчас» не требует даты. */
export function withImmediateStart(form) {
    return form;
}

const parseSalary = (value) => {
    const text = String(value ?? '').trim();
    if (!text) return null;
    const amount = Number(text);
    if (!Number.isInteger(amount) || amount < 0) {
        throw new Error('Зарплата — целое число от 0');
    }
    return amount;
};

export function emptyRequestForm() {
    return {
        companyName: '',
        tasks: '',
        qualificationRequirements: '',
        workConditions: '',
        studentCount: '1',
        cooperationFormat: '',
        readyToRequestStudents: '',
        scheduleNote: '',
        extraInfo: '',
        publishMode: 'now',
        publishedFrom: '',
        publishedTo: '',
        specialityIds: [],
        cityIds: [],
        skillIds: [],
        paid: false,
        salary: '',
        paperwork: '',
        engagement: '',
        weeklyLoad: '',
    };
}

export function formFromRequest(row) {
    let ready = '';
    if (row?.readyToRequestStudents === true) ready = 'yes';
    if (row?.readyToRequestStudents === false) ready = 'no';

    const count = Number(row?.studentCount);
    return {
        companyName: row?.title ?? row?.requestTitle ?? row?.companyName ?? '',
        tasks: row?.tasks ?? '',
        qualificationRequirements: row?.qualificationRequirements ?? '',
        workConditions: row?.workConditions ?? '',
        studentCount: String(Number.isInteger(count) && count > 0 ? count : 1),
        cooperationFormat: row?.cooperationFormat ?? '',
        readyToRequestStudents: ready,
        scheduleNote: row?.scheduleNote ?? '',
        extraInfo: row?.extraInfo ?? '',
        publishMode: row?.publishedFrom ? 'scheduled' : 'now',
        publishedFrom: fromApiDateTime(row?.publishedFrom),
        publishedTo: fromApiDateTime(row?.publishedTo),
        specialityIds: idsFrom(row?.specialityIds),
        cityIds: idsFrom(row?.cityIds),
        skillIds: idsFrom(row?.skillIds),
        paid: row?.paid === true,
        salary: row?.salary == null ? '' : String(row.salary),
        paperwork: row?.paperwork ?? '',
        engagement: row?.engagement ?? '',
        weeklyLoad: row?.weeklyLoad ?? '',
    };
}

function buildPayload(source, { draft }) {
    const tasks = String(source.tasks ?? '').trim();
    const qualificationRequirements = String(source.qualificationRequirements ?? '').trim();
    const workConditions = String(source.workConditions ?? '').trim();
    const countText = String(source.studentCount ?? '').trim();
    const studentCount = countText ? Number(countText) : null;
    const specialityIds = [...new Set(idsFrom(source.specialityIds))];
    const cityIds = [...new Set(idsFrom(source.cityIds))];
    const skillIds = [...new Set(idsFrom(source.skillIds))];
    const publishedFromInput = toApiDateTime(source.publishedFrom);
    const publishedFrom = source.publishMode === 'scheduled' ? publishedFromInput : null;
    const publishedTo = toApiDateTime(source.publishedTo);

    if (source.publishedFrom && !publishedFromInput) {
        throw new Error('Проверьте дату начала публикации');
    }
    if (source.publishedTo && !publishedTo) {
        throw new Error('Проверьте дату окончания публикации');
    }
    if (!draft && source.publishMode === 'scheduled' && !publishedFrom) {
        throw new Error('Укажите дату и время начала публикации');
    }
    if (publishedFromInput && publishedTo && publishedFromInput > publishedTo) {
        throw new Error('Начало публикации позже её конца');
    }

    const paid = source.paid === true || source.paid === 'yes' || source.paid === 'true';
    // Сервер хранит зарплату только при paid=true, поэтому в остальных случаях поле не отправляем.
    const salary = paid ? parseSalary(source.salary) : null;

    if (!draft) {
        if (!tasks || !qualificationRequirements || !workConditions) {
            throw new Error('Заполните задачи, требования и условия работы');
        }
        if (!Number.isInteger(studentCount) || studentCount < 1) {
            throw new Error('Укажите число студентов от 1');
        }
        if (!specialityIds.length) throw new Error('Выберите хотя бы одну специальность');
        if (!cityIds.length) throw new Error('Выберите хотя бы один город');
    }

    let readyToRequestStudents = null;
    if (source.readyToRequestStudents === 'yes' || source.readyToRequestStudents === true) {
        readyToRequestStudents = true;
    }
    if (source.readyToRequestStudents === 'no' || source.readyToRequestStudents === false) {
        readyToRequestStudents = false;
    }

    const enumOrNull = (value) => String(value ?? '').trim() || null;

    return {
        // Отправляем оба имени поля: title — актуальный контракт, companyName —
        // обратная совместимость со старыми версиями API.
        title: optionalText(source.companyName),
        companyName: optionalText(source.companyName),
        tasks: tasks || null,
        qualificationRequirements: qualificationRequirements || null,
        workConditions: workConditions || null,
        studentCount,
        cooperationFormat: enumOrNull(source.cooperationFormat),
        readyToRequestStudents,
        scheduleNote: optionalText(source.scheduleNote),
        extraInfo: optionalText(source.extraInfo),
        publishedFrom,
        publishedTo,
        specialityIds,
        cityIds,
        skillIds,
        paid,
        salary,
        paperwork: enumOrNull(source.paperwork),
        engagement: enumOrNull(source.engagement),
        weeklyLoad: enumOrNull(source.weeklyLoad),
    };
}

/** Полная заявка: обязательные поля проверяются до запроса. */
export function payloadFromForm(form) {
    return buildPayload(form || {}, { draft: false });
}

/** Черновик: незаполненные поля допустимы, массивы всё равно отправляются, чтобы не стереть связи. */
export function draftPayloadFromForm(form) {
    return buildPayload(form || {}, { draft: true });
}
