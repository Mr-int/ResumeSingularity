import { Fragment } from 'react';
import {
    COOPERATION_FORMAT,
    ENGAGEMENT,
    PAPERWORK,
    WEEKLY_LOAD,
    WORK_FORMATS,
    deadlineText,
    labelOf,
    namesById,
    requestStatusMeta,
    requestTitle,
} from '../../../entities/recruitment-request/index.js';
import { PencilIcon } from './requestDetailIcons.jsx';
import { RequestActionsMenu, RequestStudentsPanel, StudentOwnPanel } from './RequestDetailPanels.jsx';

const formatSalaryAmount = (value) => String(Math.trunc(Number(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const salaryText = (request) => {
    if (request?.paid !== true) return 'Без оплаты';
    const amount = Number(request?.salary);
    if (request?.salary == null || String(request.salary).trim() === '' || !Number.isFinite(amount) || amount < 0) {
        return '';
    }
    return `${formatSalaryAmount(amount)} ₽/мес`;
};

const requestMetaParts = (request, cities) => {
    const cityNames = namesById(request.cityIds, cities);
    return [
        salaryText(request),
        request.cooperationFormat ? labelOf(COOPERATION_FORMAT, request.cooperationFormat, '') : '',
        cityNames !== '—' ? cityNames : '',
        request.workFormat ? labelOf(WORK_FORMATS, request.workFormat, '') : '',
    ].filter(Boolean);
};

const requestFacts = (request) => [
    request.engagement ? labelOf(ENGAGEMENT, request.engagement, '') : '',
    request.weeklyLoad ? labelOf(WEEKLY_LOAD, request.weeklyLoad, '') : '',
    request.paperwork ? labelOf(PAPERWORK, request.paperwork, '') : '',
    deadlineText(request),
].filter(Boolean);

const RecruitmentRequestDetail = ({
    request,
    expired,
    effectiveStatus,
    specialities = [],
    cities = [],
    responses = [],
    responsesLoaded,
    loading,
    canManage,
    canEditRequest,
    canReviewResponses,
    draft,
    open,
    legacyArchived,
    saving,
    deleting,
    busyResponseId,
    responseActionError,
    isStudent,
    cardReady,
    cardId,
    ownResponse,
    needed,
    acceptedResponses,
    onEdit,
    onPublish,
    onClose,
    onDelete,
    onRespond,
    onDecision,
    onRetry,
}) => {
    const statusMeta = requestStatusMeta(expired ? 'CLOSED' : effectiveStatus);
    const title = requestTitle(request, specialities);
    const metaParts = requestMetaParts(request, cities);
    const specialityNames = namesById(request.specialityIds, specialities);
    const facts = requestFacts(request);
    const extraText = [request.scheduleNote, request.extraInfo]
        .map((value) => String(value || '').trim())
        .filter(Boolean)
        .join('\n');

    const canManageActive = canManage && !legacyArchived;
    const isClosed = effectiveStatus === 'CLOSED';
    const showEdit = canManageActive && !draft && canEditRequest;
    const showPublish = canManageActive && draft;
    const showClose = canManageActive && open;
    const showDirectDelete = canManageActive && isClosed;
    const showMenu = canManageActive && !isClosed;
    const showStudentApply = isStudent && cardReady && responsesLoaded && cardId && !ownResponse;
    const showActions = showEdit || showPublish || showClose || showDirectDelete || showMenu || showStudentApply;
    const showResponsesPanel = canManage;
    const showOwnPanel = isStudent;

    return (
        <article
            className={`catalog__article catalog__article--detail requestDetail${showResponsesPanel || showOwnPanel ? '' : ' requestDetail--single'}`}
        >
            <div className="requestDetail__left">
                <section className="requestDetail__card" aria-labelledby="request-detail-title">
                    <header className="requestDetail__top">
                        <span className={`requestDetail__status requestDetail__status--${statusMeta.tone}`}>
                            {statusMeta.label}
                        </span>
                        <h1 className="requestDetail__title" id="request-detail-title">{title}</h1>
                        {metaParts.length ? (
                            <p className="requestDetail__meta">
                                {metaParts.map((part, index) => (
                                    <Fragment key={`${part}-${index}`}>
                                        {index > 0 ? <span className="requestDetail__metaSep" aria-hidden="true">/</span> : null}
                                        <span>{part}</span>
                                    </Fragment>
                                ))}
                            </p>
                        ) : null}
                    </header>

                    <div className="requestDetail__details">
                        <div className="requestDetail__detail">
                            <span className="requestDetail__detailLabel">Специальность</span>
                            <span className="requestDetail__detailValue">
                                {specialityNames !== '—' ? specialityNames : 'Не указана'}
                            </span>
                        </div>
                        <div className="requestDetail__detail">
                            <span className="requestDetail__detailLabel">Кол-во студентов</span>
                            <span className="requestDetail__detailValue">{needed || '—'}</span>
                        </div>
                        {facts.length ? (
                            <div className="requestDetail__detail">
                                <span className="requestDetail__detailLabel">Условия</span>
                                <span className="requestDetail__detailValue">{facts.join(' · ')}</span>
                            </div>
                        ) : null}
                    </div>

                    <section className="requestDetail__box" aria-label="Описание заявки">
                        <div className="requestDetail__infoBlock">
                            <h2 className="requestDetail__infoTitle">Задачи</h2>
                            <p className="requestDetail__infoText">{request.tasks || 'Не указаны'}</p>
                        </div>
                        <div className="requestDetail__infoBlock">
                            <h2 className="requestDetail__infoTitle">Требования</h2>
                            <p className="requestDetail__infoText">{request.qualificationRequirements || 'Не указаны'}</p>
                        </div>
                        <div className="requestDetail__infoBlock">
                            <h2 className="requestDetail__infoTitle">Условия работы</h2>
                            <p className="requestDetail__infoText">{request.workConditions || 'Не указаны'}</p>
                        </div>
                        {extraText ? (
                            <div className="requestDetail__infoBlock">
                                <h2 className="requestDetail__infoTitle">Дополнительно</h2>
                                <p className="requestDetail__infoText">{extraText}</p>
                            </div>
                        ) : null}
                    </section>
                </section>

                {showActions ? (
                    <div className="requestDetail__actions">
                        {showEdit ? (
                            <button
                                type="button"
                                className="requestDetail__action requestDetail__action--primary"
                                disabled={saving || deleting}
                                onClick={onEdit}
                            >
                                Редактировать
                                <PencilIcon />
                            </button>
                        ) : null}
                        {showPublish ? (
                            <button
                                type="button"
                                className="requestDetail__action requestDetail__action--primary"
                                disabled={saving || deleting}
                                onClick={onPublish}
                            >
                                {saving ? 'Сохранение…' : 'Опубликовать'}
                            </button>
                        ) : null}
                        {showClose ? (
                            <button
                                type="button"
                                className="requestDetail__action requestDetail__action--danger"
                                disabled={saving || deleting}
                                onClick={onClose}
                            >
                                Закрыть заявку
                            </button>
                        ) : null}
                        {showDirectDelete ? (
                            <button
                                type="button"
                                className="requestDetail__action requestDetail__action--danger"
                                disabled={saving || deleting}
                                onClick={onDelete}
                            >
                                {deleting ? 'Удаление…' : 'Удалить заявку'}
                            </button>
                        ) : null}
                        {showStudentApply ? (
                            <button
                                type="button"
                                className="requestDetail__action requestDetail__action--primary"
                                disabled={saving || !open}
                                onClick={onRespond}
                            >
                                {saving ? 'Отправка…' : 'Откликнуться'}
                            </button>
                        ) : null}
                        {showMenu ? (
                            <RequestActionsMenu
                                draft={draft}
                                deleting={deleting}
                                disabled={saving || deleting}
                                onDelete={onDelete}
                            />
                        ) : null}
                    </div>
                ) : null}
            </div>

            {showResponsesPanel ? (
                <RequestStudentsPanel
                    responses={responses}
                    responsesLoaded={responsesLoaded}
                    loading={loading}
                    canReview={canReviewResponses}
                    needed={needed}
                    acceptedResponses={acceptedResponses}
                    busyResponseId={busyResponseId}
                    actionError={responseActionError}
                    onRetry={onRetry}
                    onDecision={onDecision}
                />
            ) : null}

            {showOwnPanel ? (
                <StudentOwnPanel
                    cardReady={cardReady}
                    responsesLoaded={responsesLoaded}
                    cardId={cardId}
                    ownResponse={ownResponse}
                    open={open}
                    onRetry={onRetry}
                />
            ) : null}
        </article>
    );
};

export default RecruitmentRequestDetail;
