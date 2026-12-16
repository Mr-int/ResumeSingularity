import {
    acceptRecruitmentResponse,
    rejectRecruitmentResponse,
} from '../../../entities/recruitment-request/index.js';

/** Решение рекрутера по отклику: принять или отклонить. */
export const decideRecruitmentResponse = (requestId, responseId, accept) => (
    accept
        ? acceptRecruitmentResponse(requestId, responseId)
        : rejectRecruitmentResponse(requestId, responseId)
);
