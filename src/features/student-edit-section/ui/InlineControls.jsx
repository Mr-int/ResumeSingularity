import { useRef } from 'react';
import calendarIcon from '../../../assets/icons/calendar.svg';
import arrowIcon from '../../../assets/icons/arrow_small.svg';
import statusLookingIcon from '../../../../search.svg';
import statusConsideringIcon from '../../../../looking.svg';
import statusNotLookingIcon from '../../../../not.svg';
import busynessFulltimeIcon from '../../../assets/icons/busyness-fulltime.svg';
import busynessParttimeIcon from '../../../assets/icons/busyness-parttime.svg';
import busynessProjectIcon from '../../../assets/icons/busyness-project.svg';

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

export const InlineField = ({ label, children, className = '' }) => (
    <label className={`sprField${className ? ` ${className}` : ''}`}>
        {label ? <span className="sprField__label">{label}</span> : null}
        {children}
    </label>
);

export const InlineSelect = ({ label, value, onChange, children, className = '' }) => (
    <label className={`sprField sprField--select${className ? ` ${className}` : ''}`}>
        {label ? <span className="sprField__label">{label}</span> : null}
        <span className="sprField__control">
            <select value={value} onChange={onChange}>
                {children}
            </select>
            <img src={arrowIcon} alt="" className="sprField__chevron" aria-hidden="true" />
        </span>
    </label>
);

export const InlineDate = ({ label, value, onChange, ariaLabel }) => (
    <label className="sprField sprField--date">
        {label ? <span className="sprField__label">{label}</span> : null}
        <span className="sprField__control">
            <input
                type="date"
                value={value || ''}
                aria-label={ariaLabel || label}
                onChange={onChange}
            />
            <img src={calendarIcon} alt="" className="sprField__calendar" aria-hidden="true" />
        </span>
    </label>
);

export const InlineFilePicker = ({ label = 'Выбрать файл', accept, fileName, onChange }) => {
    const inputRef = useRef(null);
    return (
        <div className="sprFilePicker">
            <input
                ref={inputRef}
                type="file"
                accept={accept}
                className="sprFilePicker__input"
                onChange={onChange}
            />
            <button
                type="button"
                className="sprFilePicker__btn"
                onClick={() => inputRef.current?.click()}
            >
                <span className="sprFilePicker__icon" aria-hidden="true">＋</span>
                <span className="sprFilePicker__text">{label}</span>
            </button>
            {fileName ? <p className="sprFilePicker__name">{fileName}</p> : null}
        </div>
    );
};

export const StatusChoiceGroup = ({
    label,
    options,
    value,
    onChange,
    allowEmpty = false,
    emptyLabel = 'Не указан',
    className = '',
}) => (
    <div className={`sprStatusChoices ${className}`}>
        <span className="sprStatusChoices__label">{label}</span>
        <div className="sprStatusChoices__list" role="radiogroup" aria-label={label}>
            {allowEmpty ? (
                <button
                    type="button"
                    role="radio"
                    aria-checked={!value}
                    className={`sprStatusChoice${!value ? ' is-active' : ''}`}
                    onClick={() => onChange('')}
                >
                    <span className="sprStatusChoice__text">{emptyLabel}</span>
                </button>
            ) : null}

            {options.map((item) => {
                const active = String(value) === String(item.value);
                const busynessIcon = item.icon ? BUSYNESS_ICONS[item.icon] : null;
                const searchIcon = item.icon ? JOB_SEARCH_ICONS[item.icon] : null;
                const iconSrc = searchIcon || busynessIcon;
                const iconKind = searchIcon ? 'search' : busynessIcon ? 'busyness' : null;

                return (
                    <button
                        key={item.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        title={item.hint || item.label}
                        className={
                            'sprStatusChoice'
                            + (active ? ' is-active' : '')
                            + (item.tone ? ` sprStatusChoice--${item.tone}` : '')
                        }
                        onClick={() => onChange(item.value)}
                    >
                        <span className="sprStatusChoice__text">{item.label}</span>

                        {iconSrc && iconKind ? (
                            <span
                                className={`sprStatusChoice__icon sprStatusChoice__icon--${iconKind}`}
                                aria-hidden="true"
                            >
                                <img src={iconSrc} alt="" />
                            </span>
                        ) : null}
                    </button>
                );
            })}
        </div>
    </div>
);
