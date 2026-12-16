import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header as AppHeader } from '../../app-header/index.js';
import './embeddedLanding.css';

/**
 * Новый маркетинговый лендинг из `public/landing`.
 *
 * Лендинг собран отдельным React-бандлом и рендерится в собственный root внутри
 * этой страницы, поэтому он не затрагивает React Router, авторизацию и остальные
 * экраны приложения. CSS подключается только на время жизни страницы, чтобы
 * классы лендинга (`.button`, `.site-header` и т.п.) не влияли на внутренние экраны.
 *
 * Для авторизованного рекрутера используется тот же бандл (те же анимации и
 * эффекты), но публичный header лендинга скрывается, а сверху рендерится
 * обычный header приложения с навигацией «Центр работодателя», «Студенты»,
 * «Проекты», «Мои заявки» и меню аккаунта.
 */
const LANDING_TITLE = 'Сингулярити Резюме — студент в вашу команду';
const LANDING_STYLE = 'landing/assets/index-DhqXWrnF.css';
const LANDING_SCRIPT = 'landing/assets/index-embed-4bcf872580.js';

const AUTH_DESTINATIONS = {
  'Войти': '/login',
  'Регистрация': '/registration',
  'Зарегистрироваться': '/registration',
};

// Не-auth CTA ведут в реальные разделы приложения вместо демо-диалогов бандла.
const PUBLIC_DESTINATIONS = {
  'Все студенты': '/students',
  'Все проекты': '/projects',
  'Стать партнером': '/registration?role=recruiter',
  'Стать партнёром': '/registration?role=recruiter',
  'Оставить заявку': '/registration?role=recruiter',
  'Открыть резюме': '/students',
  'Выбрать дату собеседования': '/chats',
};

const RECRUITER_DESTINATIONS = {
  'Отправить предложение': '/recruitment-requests/new',
  'Создать предложение': '/recruitment-requests/new',
  'Стать партнером': '/recruitment-requests/new',
  'Стать партнёром': '/recruitment-requests/new',
  'Оставить заявку': '/recruitment-requests/new',
  // Авторизованному рекрутеру регистрация не нужна — ведём в личный кабинет.
  'Регистрация': '/profile',
  'Зарегистрироваться': '/profile',
  'Войти': '/profile',
};

// Кнопки навигации дублируют якоря футера и скроллят к секциям этой же страницы.
const SECTION_DESTINATIONS = {
  'Проекты': 'students-projects',
  'Предложения': 'work-types',
  'Отзывы': 'partners',
  'Узнать больше': 'students-projects',
};

const scrollToSection = (id) => {
  const section = document.getElementById(id);
  if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

const assetUrl = (path) => `${import.meta.env.BASE_URL}${path}`;

const EmbeddedLanding = ({ variant = 'guest' }) => {
  const hostRef = useRef(null);
  const navigate = useNavigate();
  const isRecruiter = variant === 'recruiter';

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    // Бандл лендинга монтируется в host из очереди. Флаг не даёт ему случайно
    // смонтироваться в #root приложения, если страница уже размонтирована.
    window.__resumeLandingEmbedded = true;
    if (!Array.isArray(window.__resumeLandingHosts)) {
      window.__resumeLandingHosts = [];
    }

    const mountNode = document.createElement('div');
    mountNode.className = 'embedded-landing__mount';
    host.appendChild(mountNode);
    window.__resumeLandingHosts.push(mountNode);

    const styleLink = document.createElement('link');
    styleLink.id = 'embedded-landing-styles';
    styleLink.rel = 'stylesheet';
    styleLink.href = assetUrl(LANDING_STYLE);
    document.head.appendChild(styleLink);

    const previousTitle = document.title;
    document.title = LANDING_TITLE;

    let disposed = false;
    let importStarted = false;

    const handleClick = (event) => {
      const target = event.target instanceof Element ? event.target.closest('button, a') : null;
      if (!target || !host.contains(target)) return;

      const label = (target.textContent || '').replace(/\s+/g, ' ').trim();
      const destination = isRecruiter
        ? (RECRUITER_DESTINATIONS[label] ?? AUTH_DESTINATIONS[label] ?? PUBLIC_DESTINATIONS[label])
        : (AUTH_DESTINATIONS[label] ?? PUBLIC_DESTINATIONS[label]);

      // Секции и так на этой странице — скроллим, не открывая демо-диалог бандла.
      const sectionId = SECTION_DESTINATIONS[label];
      if (sectionId) {
        event.preventDefault();
        event.stopPropagation();
        scrollToSection(sectionId);
        return;
      }

      // В бандле остались устаревшие якоря (#project) — ведём на реальный раздел.
      const href = target.getAttribute('href');
      const legacyProjectAnchor = target.tagName === 'A' && href === '#project';

      if (!destination && !legacyProjectAnchor) return;

      // Не даём бандлу открыть демонстрационный диалог «недоступно».
      event.preventDefault();
      event.stopPropagation();
      navigate(destination || '/projects');
    };

    host.addEventListener('click', handleClick, true);

    const startImport = () => {
      if (disposed || importStarted) return;
      importStarted = true;
      import(/* @vite-ignore */ `${assetUrl(LANDING_SCRIPT)}?embed=${Date.now()}`).catch((error) => {
        console.error('Не удалось загрузить лендинг', error);
      });
    };

    if (styleLink.sheet) {
      startImport();
    } else {
      styleLink.addEventListener('load', startImport, { once: true });
      styleLink.addEventListener('error', startImport, { once: true });
      // Страховка на случай, если браузер не сообщит о загрузке стилей.
      const styleTimeout = window.setTimeout(startImport, 1500);
      styleLink.addEventListener('load', () => window.clearTimeout(styleTimeout), { once: true });
    }

    return () => {
      disposed = true;
      host.removeEventListener('click', handleClick, true);
      document.title = previousTitle;

      const queue = window.__resumeLandingHosts;
      const queuedIndex = Array.isArray(queue) ? queue.indexOf(mountNode) : -1;
      if (queuedIndex >= 0) queue.splice(queuedIndex, 1);

      const root = mountNode.__resumeLandingRoot;
      if (root) {
        delete mountNode.__resumeLandingRoot;
        // unmount нельзя вызывать синхронно из cleanup другого React-root.
        window.setTimeout(() => {
          try {
            root.unmount();
          } catch (error) {
            console.error('Не удалось размонтировать лендинг', error);
          }
        }, 0);
      }

      styleLink.remove();
      mountNode.remove();
    };
  }, [navigate, isRecruiter]);

  return (
    <div className={`embedded-landing${isRecruiter ? ' embedded-landing--recruiter' : ''}`}>
      {isRecruiter ? <AppHeader /> : null}
      <div className="embedded-landing__host" ref={hostRef} />
    </div>
  );
};

export default EmbeddedLanding;
