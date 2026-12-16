import { useLayoutEffect } from 'react';
import { Navigate, useLocation, useNavigationType, useParams } from 'react-router-dom';
import { CareerCenter } from '../../pages/home/index.js';
import { EmbeddedLanding } from '../../widgets/landing-frame/index.js';
import { getStoredRole, isAuthenticated } from '../../entities/session/index.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Старые URL → уникальная ссылка /profile/:id (только UUID, не /resume/create). */
export const ProfileIdRedirect = () => {
  const { id } = useParams();
  if (!id || !UUID_RE.test(id)) {
    return <Navigate to="/resume/create" replace />;
  }
  return <Navigate to={`/profile/${id}`} replace />;
};

/**
 * `/` — единый новый лендинг: для гостя и для авторизованного рекрутера
 * (с рабочим header приложения), центр карьеры для студента.
 * `/#projects` — старая ссылка: корректный редирект на новый каталог.
 */
export const CareerOrLegacyHome = () => {
  const { hash } = useLocation();
  if (hash === '#projects') {
    return <Navigate to="/projects" replace />;
  }
  if (isAuthenticated()) {
    if (getStoredRole() === 'STUDENT') {
      return <CareerCenter />;
    }
    return <EmbeddedLanding variant="recruiter" />;
  }
  return <EmbeddedLanding />;
};

/** Якоря и «Назад»/«Вперёд» браузера не трогаем: там своя позиция прокрутки. */
export const ScrollToTop = () => {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    if (hash || navigationType === 'POP') return;
    window.scrollTo(0, 0);
  }, [pathname, hash, navigationType]);

  return null;
};
