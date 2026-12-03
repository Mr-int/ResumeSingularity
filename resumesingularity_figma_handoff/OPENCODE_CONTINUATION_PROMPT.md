# OpenCode — продолжение задачи ResumeSingularity

Ты работаешь в локальном репозитории ResumeSingularity. Используй приложенный handoff `resumesingularity_figma_handoff.zip` как дополнительный источник для Figma-экрана «Мои заявки». Основное ТЗ из предыдущего сообщения пользователя остаётся в силе и полностью действует.

## Обязательный порядок
1. Сначала безопасно проверить Git и синхронизировать `develop` с `origin/develop` (`fetch`, проверить divergence/status, `pull --ff-only` только если безопасно).
2. Изучить код проекта и reference branch `codex/landing-preview`; текущий `develop` — источник функциональности, reference branch — источник визуального языка. Никакого слепого merge.
3. Реализовать landing page, сохранив текущие роли, Header, auth, routes, API, handlers и реальную загрузку студентов. CareerCenter остаётся отдельным student flow. Sansation — маркетинговые секции, Stratos — app UI. CTA Projects ведёт в рабочий `/projects`, WIP-заглушку не переносить.
4. Реализовать Figma content area «Мои заявки» по точному Frame `11015:13739`, используя handoff.
5. Проверить старые функции, сборку, lint и тесты.
6. Просмотреть diff, исключить секреты, `.env`, временные и demo-файлы.
7. Только после этого сделать обычный commit и `git push origin develop`; проверить, что HEAD совпадает с `origin/develop`.
8. Только после подтверждённого push создать локальные demo data, локальные аккаунты студента/работодателя, локальные записи заявок/проектов и запустить проект. Demo data не коммитить и не пушить.

## Figma handoff: обязательные детали
- Источник: `https://www.figma.com/design/VvMeYN0dcpCvoRET1wNGKI/Website-Singularity-Resume?node-id=11015-13739`
- Frame node: `11015:13739`.
- В ZIP есть `MyRequestsFigmaReference.jsx`, `MyRequestsFigmaReference.css`, `README.md`, `assets/ASSET_MANIFEST.md`.
- Визуальные свойства: фон `#131313`; поверхность `#1E1D1D`; разделитель `#41464B`; основной текст белый; вторичный `#B3B5B7`; розовый акцент `#FF59C2`; заголовок 48 px Stratos Regular; CTA 50 px, radius 12 px, Sansation 14 px; вкладки; сегментированный фильтр «Все / Открытые / Закрытые / Архив»; сортировка «По дате изменения»; контентная ширина 1200 px на макете 1440 px.
- Сначала изучи текущую реализацию страницы и только потом адаптируй scaffold. Не заменяй текущую бизнес-логику кодом scaffold.
- Сохрани global Header, auth, routing, API contracts, реальную загрузку заявок, текущие handlers и переходы.
- Свяжи кнопки/вкладки/фильтры/сортировку с существующими действиями. Если конкретное поведение не существует, не выдумывай endpoint или backend-поле; сообщи об ограничении.
- Не используй статические demo requests в production-компоненте.
- В `assets/ASSET_MANIFEST.md` указаны оригинальные временные Figma URLs и PowerShell команды. Скачай все ресурсы сразу в локальную папку проекта, замени URL на локальные asset paths. Не оставляй временные URL в исходниках. Если URL истекли, запроси повторный export через Figma MCP/пользователя; не подменяй изображения.
- Не устанавливай Tailwind, если текущий проект его не использует. Приведи CSS к стилевой системе проекта и его breakpoints.
- Проверь каждый видимый asset: файл существует, не пустой, соответствует своему слою/назначению и отображается с правильной геометрией.
- В макете присутствует растровый скриншот/состояние контента. Проверь исходное назначение и не вставляй его вместо реального списка заявок, если это визуальная иллюстрация состояния.

## Landing page
Используй ранее согласованные решения:
- сохранить `/` role split: EmployerLanding для employer/guest, CareerCenter для student;
- максимально перенести визуальный стиль и анимации `codex/landing-preview`, но не менять архитектуру маршрутов;
- сохранить существующий Header и функциональные компоненты;
- Hero — референсная композиция/анимации, но актуальные тексты и сценарии;
- StudentsRail можно визуально перестроить в StudentSlider, сохранив API/data;
- WorkTypes, StartCooperation scroll-story, Partners и FinalCta сохранить по логике, улучшить визуально;
- Benefits добавить, если вписывается без дублирования;
- Banner использовать без дублирующих CTA;
- Footer — объединить визуальный язык и текущие рабочие ссылки;
- не переносить WIP Projects placeholder;
- учитывать prefers-reduced-motion, адаптивность, lazy loading и производительность.

## Старые функции
Проверить без ненужной переимплементации:
- city filter;
- employer personal data edit;
- students in project cards;
- legal consents (не выдумывать утверждённые тексты);
- Resumator video integration/player (отдельно указать, если нужна admin upload);
- student account settings;
- student/employer Header variants.

## Диагностика «сайт не грузится»
Пользователь сообщает, что сайт не грузится, но не считает его полностью упавшим. Проверить реальные причины: frontend/backend, Docker, порты, env presence (не раскрывать значения секретов), API connectivity, CORS, TLS, browser console, auth/data-loading. Не менять production и не использовать production DB.

## Git safety
- Только `develop`; не переходить на `main`.
- Запрещены `reset --hard`, `git clean`, force push, destructive rebase, удаление stash и перезапись незакоммиченных изменений.
- Если дерево грязное или ветки разошлись небезопасно — остановись и доложи, не пытайся «починить» разрушительными командами.
- Demo data строго после подтверждённого push. Используй локальную БД/seed, `.git/info/exclude` или корректный `.gitignore`, проверь `git check-ignore` и `git status`. Не добавляй demo seed к tracked files, если это нарушает требование «не пушить demo data».

## Итоговый отчёт
Разделы: Git (fetch/pull, исходный и финальный HEAD, commit, push, совпадение origin/develop); Landing (секции, assets, animations, функциональность); Figma (что портировано, assets, handlers/API, fidelity/ограничения); проверки (команды и реальные результаты); диагностика сайта; demo environment (локальные URL, учётки, команды запуска/reseed/stop, подтверждение ignore и отсутствия demo в Git). Используй DONE/PARTIAL/BLOCKED. Не заявляй DONE без фактической проверки.
