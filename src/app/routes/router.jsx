import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { Students } from '../../pages/students/index.js';
import { Resume } from '../../pages/student-profile/index.js';
import { Settings } from '../../pages/account/index.js';
import { ChatsPage as Chats } from '../../pages/chats/index.js';
import ProtectedRoute from './ProtectedRoute.jsx';
import { FloatingButton } from '../../widgets/contact-lead/index.js';
import { Auth } from '../../pages/auth/index.js';
import { StatusError } from '../../pages/error/index.js';
import { ResumeCreator } from '../../pages/resume-create/index.js';
import { ProjectsPage } from '../../pages/projects/index.js';
import { ProjectPage } from '../../pages/project/index.js';
import { RecruitmentRequestsPage } from '../../pages/recruitment-list/index.js';
import { CreateRecruitmentRequestPage } from '../../pages/recruitment-create/index.js';
import { RecruitmentRequestPage } from '../../pages/recruitment-request/index.js';
import { routerBasename } from '../../shared/config/appBase.js';
import AnalyticsPageViews from '../analytics/AnalyticsPageViews.jsx';
import { CareerOrLegacyHome, ProfileIdRedirect, ScrollToTop } from './redirects.jsx';

const AppRoutes = () => {
  const location = useLocation();
  const [isRouteLoading, setIsRouteLoading] = useState(false);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    setIsRouteLoading(true);
    const timeoutId = window.setTimeout(() => {
      setIsRouteLoading(false);
    }, 450);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [location.pathname]);

  return (
      <>
        <AnalyticsPageViews />
        <ScrollToTop />
        <Routes>
          <Route path='/' element={<CareerOrLegacyHome />} />
          <Route path='/login' element={<Auth />} />
          <Route path='/registration' element={<Auth />} />
          <Route path='/forgot-password' element={<Auth />} />
          <Route path='/projects' element={
            <ProtectedRoute>
              <ProjectsPage />
            </ProtectedRoute>
          } />
          <Route path='/projects/:id' element={
            <ProtectedRoute>
              <ProjectPage />
            </ProtectedRoute>
          } />
          <Route path='/recruitment-requests' element={
            <ProtectedRoute>
              <RecruitmentRequestsPage />
            </ProtectedRoute>
          } />
          <Route path='/recruitment-requests/new' element={
            <ProtectedRoute>
              <CreateRecruitmentRequestPage />
            </ProtectedRoute>
          } />
          <Route path='/recruitment-requests/:id' element={
            <ProtectedRoute>
              <RecruitmentRequestPage />
            </ProtectedRoute>
          } />
          <Route path='/students' element={
            <ProtectedRoute>
              <Students />
            </ProtectedRoute>
          } />
          {/* Свой профиль / настройки */}
          <Route path='/profile' element={
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          } />
          {/* Уникальная ссылка на студента: /profile/{uuid} */}
          {/* Статичный путь выше /resume/:id, иначе «create» уходит в GET student/create */}
          <Route path='/resume/create' element={
            <ProtectedRoute>
              <ResumeCreator />
            </ProtectedRoute>
          } />
          <Route path='/profile/:id' element={
            <ProtectedRoute>
              <Resume />
            </ProtectedRoute>
          } />
          <Route path='/resume/:id' element={<ProfileIdRedirect />} />
          <Route path='/studentsResume/:id' element={<ProfileIdRedirect />} />
          <Route path='/settings' element={<Navigate to="/profile" replace />} />
          <Route path='/chats' element={
            <ProtectedRoute>
              <Chats />
            </ProtectedRoute>
          } />
          <Route path='/plug' element={<Navigate to="/resume/create" replace />} />
          <Route path='/onboarding' element={<Navigate to="/resume/create" replace />} />
          <Route path='/error/:code' element={<StatusError />} />
          <Route path='*' element={<StatusError code="404" />} />
        </Routes>
        <FloatingButton />

        {isRouteLoading && (
            <div className="appRouteLoader" aria-label="Загрузка страницы">
              <div className="appRouteLoader__spinner"></div>
            </div>
        )}
      </>
  );
};

export const AppRouter = () => (
  <Router basename={routerBasename}>
      <AppRoutes />
  </Router>
);

export default AppRouter;
