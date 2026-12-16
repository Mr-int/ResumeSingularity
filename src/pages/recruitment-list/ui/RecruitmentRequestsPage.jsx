import { RecruiterRequestsPage, StudentOffersPage } from '../../../widgets/recruitment-board/index.js';
import { getStoredRole } from '../../../entities/session/index.js';

/**
 * Рекрутер видит страницу «Мои заявки», студент — «Предложения».
 * Страницы вынесены в виджет recruitment-board, здесь только выбор по роли.
 */
const RecruitmentRequestsPage = () => {
    const role = getStoredRole();
    if (role === 'RECRUITER') {
        return <RecruiterRequestsPage />;
    }
    return <StudentOffersPage />;
};

export default RecruitmentRequestsPage;
