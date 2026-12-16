import { respondToRecruitment } from '../../../entities/recruitment-request/index.js';

/** Отклик студента на опубликованную заявку. */
export const sendRecruitmentResponse = (requestId) => respondToRecruitment(requestId);
