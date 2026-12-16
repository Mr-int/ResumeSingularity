import {
    publishRecruitmentDraft,
    updateRecruitmentRequest,
} from '../../../entities/recruitment-request/index.js';

/** Сохранение изменений заявки (черновик или редактирование). */
export const saveRecruitmentRequest = (id, payload) => updateRecruitmentRequest(id, payload);

/** Публикация черновика после сохранения полной формы. */
export const publishRecruitmentRequest = (id) => publishRecruitmentDraft(id);
