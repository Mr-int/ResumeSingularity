import BirthDatePicker from '../resumeCreator/StepForm/BirthDatePicker/BirthDatePicker.jsx';

const localDateString = (date) => {
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const datePart = (value) => {
    const match = String(value || '').match(/^(\d{4}-\d{2}-\d{2})/);
    return match?.[1] || '';
};

const DateTimePicker = ({
    id,
    value = '',
    onChange,
    minDate = '',
    disabled = false,
    placeholder = 'Выберите дату',
}) => {
    const today = localDateString(new Date());
    const date = datePart(value);
    const minSelectableDate = minDate && minDate > today ? minDate : today;
    const maxYear = new Date().getFullYear() + 10;
    const maxDate = `${maxYear}-12-31`;

    return (
        <div className="requestForm__dateTime">
            <BirthDatePicker
                id={`${id}-date`}
                value={date}
                minDate={minSelectableDate}
                maxDate={maxDate}
                maxYear={maxYear}
                placeholder={placeholder}
                ariaLabel={placeholder}
                disabled={disabled}
                onChange={onChange}
            />
        </div>
    );
};

export default DateTimePicker;
