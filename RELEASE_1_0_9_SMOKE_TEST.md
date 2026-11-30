# RELEASE 1.0.9 — ручной smoke-test (develop)

Документ для проверки в браузере после деплоя `develop`. Реальные изменения данных
на production без отдельного разрешения **не выполнять**.

## Включение и отключение диагностики

В консоли браузера:

```js
localStorage.setItem('SINGULARITY_DEBUG_109', '1')
```

После проверки:

```js
localStorage.removeItem('SINGULARITY_DEBUG_109')
```

Все сообщения имеют префикс `[SINGULARITY DEBUG 1.0.9]`. Диагностика выключена по умолчанию.
При выключенном флаге не вычисляются структуры DTO, не запускается таймер и нет `console.log`.
Диагностика не добавляет HTTP-запросов.

## Что безопасно выводить

- `scenario`, `stage`, `endpoint`, `method`, `httpStatus`, `ok`, `errorType`, `durationMs`;
- `shape` — только имена полей и типы;
- `present` — только факты наличия полей;
- `ids` — технические ID карточек, заявок и откликов;
- `flags` — состояния загрузки, роли, статусы и булевы решения.

Запрещено и не логируется: токены, cookies, Authorization, пароли, коды подтверждения,
email, телефоны, личные сообщения, полные профили и тела запросов/ответов. Текст `error.message`
в диагностику не попадает — только `errorType` (HTTP-статус или имя типа ошибки).

---

## Сценарий A — работодатель

**Требуется:** тестовый аккаунт работодателя с карточкой и собственной заявкой.

1. Включить диагностику и войти.
   - Ожидаемые сценарии: `auth.login`, `authMe.load` со `stage=login.post-auth-me`.
   - Проверить `httpStatus`, `ok`, наличие `ids.id`, `flags.role`, `flags.emailVerified`.
2. Открыть `/recruitment-requests` и свою заявку.
   - Ожидаемые сценарии: `recruiterMe.load`, `requestPage.open`, `requestPage.ownerDecision`.
   - `requestPage.ownerDecision` должен показать `cardIdKnown=true`, `decision=manage`
     только если `ids.recruiterId` совпадает с `ids.cardId`.
   - Если `recruiterId` отсутствует, `canManage=false` и кнопки управления скрыты.
3. Просмотреть отклики.
   - Ожидаемый сценарий: `response.status` со `stage=responses.fetch`.
   - При ошибке загрузки откликов проверяется сообщение и кнопка «Повторить».
4. На тестовой заявке нажать «Закрыть», затем «В архив».
   - Ожидаемые сценарии: `request.manage` с `stage=request.close` / `request.archive`.
   - В `apiClient` также будут логи с `debugScenario=request.manage`.

**Вопрос backend:** подтвердить, что `recruitment-requests[].recruiterId` — это id карточки
`GET /recruiter/me.id`, а не `users.id` из `/auth/me`.

---

## Сценарий B — студент

**Требуется:** тестовый аккаунт студента с карточкой и тестовая заявка.

1. Войти и открыть заявку.
   - Ожидаемые сценарии: `auth.login`, `authMe.load`, `studentMe.load`, `requestPage.open`.
2. До завершения загрузки карточки/откликов кнопка «Откликнуться» не должна появляться.
   - В логе `response.status` не должно быть `ownResponseFound=true` при `responsesLoaded=false`.
3. Откликнуться на тестовую заявку.
   - Ожидаемый сценарий: `response.submit`.
   - `HTTP_409` означает уже существующий отклик (`note="duplicate response"`).
4. Обновить страницу.
   - `response.status` должен показать `state=found` и актуальный `responseStatus`.
5. Попросить работодателя принять отклик; обновить страницу студента.
   - Ожидаемый `responseStatus=ACCEPTED` и отображение «Принят».

**Вопрос backend:** подтвердить, что `responses[].studentId` — id карточки студента
(`GET /student/me.id`), и что созданный отклик сразу возвращается в списке.

---

## Сценарий C — личный кабинет

**Фактическое состояние `develop`:** маршрут `/account` перенаправляет на `/profile`;
отдельной страницы редактирования email/телефона и смены пароля на `develop` нет.
Поэтому UI-сценарии `account.emailChange`, `account.phoneChange` и часть
`account.emailConfirmation` на этом деплое недоступны. Сервисные функции и диагностика
для них подготовлены, но реальные события появятся только после отдельного переноса
соответствующего UI.

Доступные проверки:

1. Открыть `/profile`.
   - Ожидаемые сценарии: `studentMe.load` / `recruiterMe.load`, `account.load`.
   - Проверить `ids.cardId`, `ok`, `flags.ready=true`.
2. Проверить обработку 404/403 для чужой роли: кабинет не должен падать с белым экраном.
3. Если separate Account UI будет перенесён отдельно:
   - `account.load` — загрузка `/auth/me`;
   - `account.emailChange` / `account.phoneChange` — PATCH `/auth/me`, `flags.requestedEmail`,
     `flags.requestedPhone`, `flags.responseEmpty`;
   - `account.emailConfirmation` — подтверждение кода;
   - `account.emailResend` — повторная отправка кода;
   - `account.passwordChange` — смена пароля.
   - Важно: пустой успешный PATCH не должен обнулять email/телефон или сбрасывать
     `emailVerified` в `false`.

**Вопросы backend:** формат ответа `PATCH /auth/me`, наличие полей `email`, `phoneNumber`,
`emailVerified`; отправляется ли письмо при смене email; инвалидируется ли сессия после
смены пароля.

---

## Сценарий D — регрессия и ProtectedRoute

1. Выйти из аккаунта и открыть защищённый маршрут.
   - Редирект на `/login` допускается только если сессия действительно не определена.
2. Войти как неподтверждённый рекрутер.
   - До завершения `/auth/me` не должно быть редиректа на `/registration`.
   - После завершения проверки — ожидаемый переход на подтверждение почты.
3. Открыть `/profile`, `/projects`, `/recruitment-requests`, `/chats`.
   - Проверить, что стили `accountPage.css` не ломают остальные страницы.
   - `account.css` на `develop` отсутствует, конфликта классов `.accountPage*` нет.
4. Проверить мобильную ширину: нет горизонтального скролла.

---

## Доступные проверки

```bash
npm test
npm run build
npm run lint
git diff --check
```

`npm test` проверяет: выключенную диагностику, отсутствие `console` при выключенном флаге,
безопасные поля при включённом флаге, отсутствие PII в ошибках, неизвестный статус отклика,
неизвестного владельца, пустой PATCH, отсутствие `emailVerified` и отсутствие раннего редиректа.

## Исключения релиза

- Endpoint `student/career-video` и видео Центра карьеры в этой задаче не тестируются и не меняются.
- Юридические согласия остаются BLOCKED до подтверждения требований юристов.
- Реальную backend-интеграцию считаем неподтверждённой до разбора браузерных логов.
