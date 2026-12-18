# TODO для бэкенда: фильтрация «Заявки партнёра»

Swagger на публичном API (`/v3/api-docs`, `/swagger-ui`, `/api-docs`, `/plt/v1/v3/api-docs`, `/openapi.json`)
на момент реализации возвращал 404, поэтому схема `FilterRecruitmentRequestReq` не проверена.
Фронтенд отправляет поля ниже в теле `POST /recruitment-requests/filter?page={page}&size={size}`.
Нужно подтвердить точные имена/типы полей и при необходимости поправить
`src/entities/recruitment-request/model/recruitmentRequestFilters.js`
(`toRequestFilterCriteria`, `buildRecruitmentFilterRequest`).

## Поля тела запроса

| Поле | Тип на фронте | Комментарий |
| --- | --- | --- |
| `status` | `DRAFT \| OPEN \| CLOSED \| ARCHIVED` | Вкладка/статус. `DRAFT` не должен требовать дату публикации. |
| `hasNewResponses` | `boolean` | `true` — есть новые отклики, `false` — новых нет. Если на бэкенде enum, заменить на `ALL/WITH_NEW/WITHOUT_NEW` или аналогичный. |
| `cityIds` | `Array<number \| string>` | Числовые ID из `POST /city/filter` отправляются числами. |
| `specialityIds` | `Array<number \| string>` | ID из `POST /speciality/filter`. |
| `companyIds` | `Array<number \| string>` | ID из `POST /company/filter`. В форме заявки компания сохраняется как `companyId`. |
| `workFormats` | `Array<'OFFICE' \| 'REMOTE' \| 'HYBRID'>` | Формат работы. В текущей форме создания/редактирования заявки поле `workFormat` не отправляется — нужно подтвердить, что бэкенд его хранит/возвращает и что значения именно `OFFICE/REMOTE/HYBRID`. |
| `publishedFrom`, `publishedTo` | `yyyy-MM-dd` | Диапазон даты публикации. Для вкладки `DRAFT` не отправляется. |
| `createdFrom`, `createdTo` | `yyyy-MM-dd` | Диапазон даты создания заявки. |
| `responsesCountFrom`, `responsesCountTo` | `number` (целое, `>= 0`) | Диапазон количества откликов. |
| `salaryFrom`, `salaryTo` | `number` (`>= 0`) | Диапазон зарплаты; в UI принимается и дробное значение с запятой/точкой. |
| `studentsNeededFrom`, `studentsNeededTo` | `number` (целое, `>= 1`) | Диапазон количества мест (сейчас в заявке это `studentCount`). |
| `sortBy` | `title \| publishedFrom \| responsesCount \| updatedAt` | `title` + `ASC` — «По названию (А–Я)». «По умолчанию» — без `sortBy`/`sortDirection`. Подтвердить имена полей сортировки, особенно `publishedFrom` и `updatedAt`. |
| `sortDirection` | `'ASC' \| 'DESC'` | Направление сортировки. |

## Ожидаемые поля в ответе списка заявок

Для отображения карточек, фильтров и сортировки фронтенд ожидает у заявки:
`id`, `status`, `companyId`, `companyName`/`title`, `specialityIds`, `cityIds`,
`workFormat`, `publishedFrom`, `publishedTo`, `createdAt`, `updatedAt`, `studentCount`,
`salary`, `paid`, `cooperationFormat`, `engagement`, `recruiterId`.
Также нужны `responsesCount` (или возможность получить число откликов для фильтра/сортировки)
и признак нового отклика для `hasNewResponses` (иначе быстрый фильтр не сможет работать на бэкенде).

## Пагинация

Запрос: query `page` (с 0), `size` (до 100). Ответ: `data` или `content` + `totalElements`, `totalPages`.
Фронтенд сбрасывает `page` на 1 (в API — на 0) при смене любого фильтра, вкладки, статуса или сортировки.
