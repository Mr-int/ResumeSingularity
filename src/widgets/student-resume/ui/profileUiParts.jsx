import React from 'react';
import editIcon from '../../../assets/icons/edit.svg';
import editFilledIcon from '../../../assets/icons/edit-filled.svg';
import statusLookingIcon from '../../../assets/icons/status-looking.svg';
import statusConsideringIcon from '../../../assets/icons/status-considering.svg';
import statusNotLookingIcon from '../../../assets/icons/status-not-looking.svg';
import busynessFulltimeIcon from '../../../assets/icons/busyness-fulltime.svg';
import busynessParttimeIcon from '../../../assets/icons/busyness-parttime.svg';
import busynessProjectIcon from '../../../assets/icons/busyness-project.svg';
import infoHintIcon from '../../../assets/icons/info-hint.svg';
import {
    getBusynessIconKind,
    getJobSearchIconKind,
} from '../../../entities/student/index.js';

const BUSYNESS_ICONS = {
    fulltime: busynessFulltimeIcon,
    parttime: busynessParttimeIcon,
    project: busynessProjectIcon,
};

const JOB_SEARCH_ICONS = {
    looking: statusLookingIcon,
    considering: statusConsideringIcon,
    notLooking: statusNotLookingIcon,
};


export const BusynessIcon = ({ value }) => {
    const kind = getBusynessIconKind(value);
    const src = kind ? BUSYNESS_ICONS[kind] : null;
    if (!src) return null;
    return (
        <span className="studentProfileResume__statusTypeIcon studentProfileResume__statusTypeIcon--busyness" aria-hidden="true">
            <img src={src} alt="" />
        </span>
    );
};

export const JobSearchIcon = ({ value }) => {
    const kind = getJobSearchIconKind(value);
    const src = kind ? JOB_SEARCH_ICONS[kind] : null;
    if (!src) return null;
    return (
        <span className="studentProfileResume__statusTypeIcon studentProfileResume__statusTypeIcon--search" aria-hidden="true">
            <img src={src} alt="" />
        </span>
    );
};

export const IconEdit = ({ className = 'studentProfileResume__btnIcon', filled = false }) => (
    <img
        src={filled ? editFilledIcon : editIcon}
        alt=""
        className={className}
        width={filled ? 24 : 14}
        height={filled ? 24 : 14}
        aria-hidden="true"
    />
);

export const MiniEdit = ({ visible, onClick, label }) => {
    if (!visible || !onClick) return null;
    return (
        <button
            type="button"
            className="studentProfileResume__miniEdit"
            aria-label={label}
            onClick={onClick}
        >
            <IconEdit className="studentProfileResume__miniEditIcon" />
        </button>
    );
};

/** Info из Figma + совет Frame 886 (10287:13339), стрелка Vector 108 сверху. */
export const StatusInfoTip = ({ text }) => {
    if (!text) return null;
    return (
        <span className="studentProfileResume__statusInfo">
            <button
                type="button"
                className="studentProfileResume__statusInfoBtn"
                aria-label="Подробнее"
            >
                <img src={infoHintIcon} alt="" width={14} height={14} aria-hidden="true" />
            </button>
            <span className="studentProfileResume__statusTooltip" role="tooltip">
                <span className="studentProfileResume__statusTooltipArrow" aria-hidden="true" />
                <span className="studentProfileResume__statusTooltipBody">{text}</span>
            </span>
        </span>
    );
};
