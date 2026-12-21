/**
 * Чистые преобразования формы заявки 1.0.9.
 * Здесь нет Vite-конфигурации и браузерных API — модуль можно проверять в Node.
 */
import { localDateString } from '../../../shared/lib/dates.js';
import { PAY_PERIOD, PROJECT_COOPERATION_FORMAT, SALARY_TAX } from './recruitmentStatus.js';

const asArray = (value) => (Array.isArray(value) ? value : []);

const LOCAL_DATE = /^(\d{4})-(\d{2})-(\d{2})/;

const isValidDatePart = (value) => {
    const match = String(value || '').match(LOCAL_DATE);
    if (!match) return false;
    const [, yearText, monthText, dayText] = match;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year
        && date.getMonth() === month - 1
        && date.getDate() === day;
};

export function fromApiDateTime(value) {
    if (!value) return '';
    const text = String(value);
    const date = text.slice(0, 10);
    return isValidDatePart(date) ? date : '';
}

export function toApiDateTime(value, { endOfDay = false } = {}) {
    if (value == null) return null;
    const text = String(value).trim();
    if (!text) return null;
    const date = text.slice(0, 10);
    if (!isValidDatePart(date)) return null;
    return `${date}T${endOfDay ? '23:59:59' : '00:00:00'}`;
}

const idsFrom = (value) =>
    asArray(value)
        .map((item) => (item && typeof item === 'object' ? item.id : item))
        .map(Number)
        .filter((id) => Number.isInteger(id) && id > 0);

const optionalText = (value) => String(value ?? '').trim() || null;

const hasEnumValue = (map, value) =>
    Object.prototype.hasOwnProperty.call(map, String(value ?? '').trim());

/** Ошибка заполнения формы: её текст можно показывать пользователю как есть. */
const validationError = (message) => {
    const error = new Error(message);
    error.validation = true;
    return error;
};

/** Оставлено для совместимости со старыми импортами; «Сейчас» не требует даты. */
export function withImmediateStart(form) {
    return form;
}

const parseSalary = (value) => {
    const text = String(value ?? '').trim();
    if (!text) return null;
    const amount = Number(text);
    if (!Number.isInteger(amount) || amount < 0) {
        throw validationError('Зарплата — целое число от 0');
    }
    return amount;
};

const salaryIsValid = (value) => {
    const text = String(value ?? '').trim();
    if (!text) return true;
    const amount = Number(text);
    return Number.isInteger(amount) && amount >= 0;
};

const isValidFutureOrToday = (value) => {
    const dateTime = toApiDateTime(value);
    if (!dateTime) return false;
    return dateTime.slice(0, 10) >= localDateString();
};

const FORM_ERROR_KEYS = [
    'publishedFrom',
    'publishedTo',
    'salary',
    'payPeriod',
    'salaryTax',
    'companyName',
    'tasks',
    'qualificationRequirements',
    'workConditions',
    'studentCount',
    'specialityIds',
    'cityIds',
];

const requestFormFacts = (form) => {
    const source = form || {};
    const countText = String(source.studentCount ?? '').trim();
    const publishedFromInput = toApiDateTime(source.publishedFrom);
    const publishedTo = toApiDateTime(source.publishedTo, { endOfDay: true });
    return {
        source,
        companyName: optionalText(source.companyName),
        tasks: String(source.tasks ?? '').trim(),
        qualificationRequirements: String(source.qualificationRequirements ?? '').trim(),
        workConditions: String(source.workConditions ?? '').trim(),
        studentCount: countText ? Number(countText) : null,
        specialityIds: [...new Set(idsFrom(source.specialityIds))],
        cityIds: [...new Set(idsFrom(source.cityIds))],
        publishedFromInput,
        publishedFrom: source.publishMode === 'scheduled' ? publishedFromInput : null,
        publishedTo,
        today: localDateString(),
        paid: source.paid === true || source.paid === 'yes' || source.paid === 'true',
    };
};

const requestFormFieldError = (name, facts, { requireCompanyName = false } = {}) => {
    switch (name) {
        case 'publishedFrom':
            if (facts.source.publishedFrom && !facts.publishedFromInput) {
                return 'Проверьте дату начала публикации';
            }
            if (facts.source.publishMode === 'scheduled' && !facts.publishedFrom) {
                return 'Укажите дату начала публикации';
            }
            if (facts.publishedFrom && facts.publishedFrom.slice(0, 10) < facts.today) {
                return 'Дата начала публикации не может быть в прошлом';
            }
            return '';
        case 'publishedTo':
            if (facts.source.publishedTo && !facts.publishedTo) {
                return 'Проверьте дату окончания публикации';
            }
            if (facts.publishedTo && facts.publishedTo.slice(0, 10) < facts.today) {
                return 'Дата окончания публикации не может быть в прошлом';
            }
            if (facts.publishedFrom && facts.publishedTo && facts.publishedFrom > facts.publishedTo) {
                return 'Начало публикации позже её конца';
            }
            return '';
        case 'salary':
            return facts.paid && !salaryIsValid(facts.source.salary)
                ? 'Зарплата — целое число от 0'
                : '';
        case 'payPeriod':
            if (!facts.paid) return '';
            return hasEnumValue(PAY_PERIOD, facts.source.payPeriod)
                ? ''
                : 'Выберите период оплаты';
        case 'salaryTax':
            if (!facts.paid) return '';
            return hasEnumValue(SALARY_TAX, facts.source.salaryTax)
                ? ''
                : 'Выберите налогообложение';
        case 'companyName':
            return requireCompanyName && !facts.companyName
                ? 'Укажите название компании'
                : '';
        case 'tasks':
            return facts.tasks ? '' : 'Заполните задачи';
        case 'qualificationRequirements':
            return facts.qualificationRequirements ? '' : 'Заполните требования к квалификации';
        case 'workConditions':
            return facts.workConditions ? '' : 'Опишите условия работы';
        case 'studentCount':
            return !Number.isInteger(facts.studentCount) || facts.studentCount < 1
                ? 'Укажите число студентов от 1'
                : '';
        case 'specialityIds':
            return facts.specialityIds.length ? '' : 'Выберите хотя бы одну специальность';
        case 'cityIds':
            return facts.cityIds.length ? '' : 'Выберите хотя бы один город';
        default:
            return '';
    }
};

/**
 * Пофайловая проверка полного заполнения формы по тем же правилам,
 * что применяет `payloadFromForm`. Дополнительных требований не добавляет.
 * Возвращает объект { [имяПоля]: текстОшибки }.
 */
export function validateRequestForm(form, options = {}) {
    const facts = requestFormFacts(form);
    const errors = {};
    FORM_ERROR_KEYS.forEach((name) => {
        const message = requestFormFieldError(name, facts, options);
        if (message) errors[name] = message;
    });
    return errors;
}

/**
 * Проверка только перечисленных полей (например, уже показанных ошибок
 * после изменения формы). Новые ошибки здесь не появляются.
 */
export function validateRequestFormFields(names, form, options = {}) {
    if (!Array.isArray(names) || names.length === 0) return {};
    const facts = requestFormFacts(form);
    const errors = {};
    names.forEach((name) => {
        if (!FORM_ERROR_KEYS.includes(name)) return;
        const message = requestFormFieldError(name, facts, options);
        if (message) errors[name] = message;
    });
    return errors;
}

/**
 * Заполненность формы для индикатора: считает только реальные обязательные поля,
 * включая условную дату начала запланированной публикации.
 */
export function requestFormCompletion(form, { requireCompanyName = false } = {}) {
    const source = form || {};
    const checks = [];

    if (requireCompanyName) checks.push(Boolean(optionalText(source.companyName)));
    checks.push(Boolean(String(source.tasks ?? '').trim()));
    checks.push(Boolean(String(source.qualificationRequirements ?? '').trim()));
    checks.push(Boolean(String(source.workConditions ?? '').trim()));
    const countText = String(source.studentCount ?? '').trim();
    const studentCount = countText ? Number(countText) : null;
    checks.push(Number.isInteger(studentCount) && studentCount >= 1);
    checks.push(idsFrom(source.specialityIds).length > 0);
    checks.push(idsFrom(source.cityIds).length > 0);
    const paid = source.paid === true || source.paid === 'yes' || source.paid === 'true';
    if (paid) {
        checks.push(hasEnumValue(PAY_PERIOD, source.payPeriod));
        checks.push(hasEnumValue(SALARY_TAX, source.salaryTax));
    }
    if (source.publishMode === 'scheduled') {
        checks.push(isValidFutureOrToday(source.publishedFrom));
    }

    const total = checks.length;
    const completed = checks.filter(Boolean).length;
    return {
        completed,
        total,
        percent: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
}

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
        payPeriod: '',
        salaryTax: '',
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
    const publishedFrom = fromApiDateTime(row?.publishedFrom);
    const today = localDateString();
    return {
        companyName: row?.companyName ?? row?.requestTitle ?? row?.title ?? '',
        tasks: row?.tasks ?? '',
        qualificationRequirements: row?.qualificationRequirements ?? '',
        workConditions: row?.workConditions ?? '',
        studentCount: String(Number.isInteger(count) && count > 0 ? count : 1),
        cooperationFormat: row?.cooperationFormat ?? '',
        readyToRequestStudents: ready,
        scheduleNote: row?.scheduleNote ?? '',
        extraInfo: row?.extraInfo ?? '',
        publishMode: publishedFrom > today ? 'scheduled' : 'now',
        publishedFrom,
        publishedTo: fromApiDateTime(row?.publishedTo),
        specialityIds: idsFrom(row?.specialityIds),
        cityIds: idsFrom(row?.cityIds),
        skillIds: idsFrom(row?.skillIds),
        paid: row?.paid === true,
        salary: row?.salary == null ? '' : String(row.salary),
        payPeriod: row?.payPeriod ?? '',
        salaryTax: row?.salaryTax ?? '',
        paperwork: row?.paperwork ?? '',
        engagement: row?.engagement ?? '',
        weeklyLoad: row?.weeklyLoad ?? '',
    };
}

function buildPayload(source, { draft, requireCompanyName = false }) {
    const companyName = optionalText(source.companyName);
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
    const publishedTo = toApiDateTime(source.publishedTo, { endOfDay: true });
    const today = localDateString();

    if (source.publishedFrom && !publishedFromInput) {
        throw validationError('Проверьте дату начала публикации');
    }
    if (source.publishedTo && !publishedTo) {
        throw validationError('Проверьте дату окончания публикации');
    }
    if (!draft && source.publishMode === 'scheduled' && !publishedFrom) {
        throw validationError('Укажите дату начала публикации');
    }
    if (!draft && publishedFrom && publishedFrom.slice(0, 10) < today) {
        throw validationError('Дата начала публикации не может быть в прошлом');
    }
    if (!draft && publishedTo && publishedTo.slice(0, 10) < today) {
        throw validationError('Дата окончания публикации не может быть в прошлом');
    }
    if (publishedFrom && publishedTo && publishedFrom > publishedTo) {
        throw validationError('Начало публикации позже её конца');
    }

    const enumOrNull = (value) => String(value ?? '').trim() || null;
    const paid = source.paid === true || source.paid === 'yes' || source.paid === 'true';
    // Сервер хранит зарплату только при paid=true, поэтому в остальных случаях поле не отправляем.
    const salary = paid ? parseSalary(source.salary) : null;
    const requestedPayPeriod = enumOrNull(source.payPeriod);
    const payPeriod = paid ? requestedPayPeriod : null;
    const salaryTax = paid ? enumOrNull(source.salaryTax) : null;

    if (!draft) {
        if (paid && !hasEnumValue(PAY_PERIOD, payPeriod)) {
            throw validationError('Выберите период оплаты');
        }
        if (paid && !hasEnumValue(SALARY_TAX, salaryTax)) {
            throw validationError('Выберите налогообложение');
        }
        // У работодателя название компании берётся из профиля на сервере,
        // поэтому этот пункт включается только для админского создания заявки.
        if (requireCompanyName && !companyName) {
            throw validationError('Укажите название компании');
        }
        if (!tasks || !qualificationRequirements || !workConditions) {
            throw validationError('Заполните задачи, требования и условия работы');
        }
        if (!Number.isInteger(studentCount) || studentCount < 1) {
            throw validationError('Укажите число студентов от 1');
        }
        if (!specialityIds.length) throw validationError('Выберите хотя бы одну специальность');
        if (!cityIds.length) throw validationError('Выберите хотя бы один город');
    }

    let readyToRequestStudents = null;
    if (source.readyToRequestStudents === 'yes' || source.readyToRequestStudents === true) {
        readyToRequestStudents = true;
    }
    if (source.readyToRequestStudents === 'no' || source.readyToRequestStudents === false) {
        readyToRequestStudents = false;
    }

    let cooperationFormat = enumOrNull(source.cooperationFormat);
    // Оплата за проект возможна только в проектном формате сотрудничества.
    if (requestedPayPeriod === 'PROJECT' && cooperationFormat !== PROJECT_COOPERATION_FORMAT) {
        cooperationFormat = PROJECT_COOPERATION_FORMAT;
    }

    return {
        // Название компании. Для работодателя сервер подставляет его из профиля,
        // для администратора оно приходит из формы.
        companyName,
        tasks: tasks || null,
        qualificationRequirements: qualificationRequirements || null,
        workConditions: workConditions || null,
        studentCount,
        cooperationFormat,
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
        payPeriod,
        salaryTax,
        paperwork: enumOrNull(source.paperwork),
        engagement: enumOrNull(source.engagement),
        weeklyLoad: enumOrNull(source.weeklyLoad),
    };
}

/** Полная заявка: обязательные поля проверяются до запроса. */
export function payloadFromForm(form, { requireCompanyName = false } = {}) {
    return buildPayload(form || {}, { draft: false, requireCompanyName });
}

/** Черновик: незаполненные поля допустимы, массивы всё равно отправляются, чтобы не стереть связи. */
export function draftPayloadFromForm(form) {
    return buildPayload(form || {}, { draft: true });
}
