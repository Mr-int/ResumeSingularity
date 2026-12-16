import BirthDatePicker from '../../../shared/ui/date-picker/BirthDatePicker.jsx';
import { localDateString } from '../../../shared/lib/dates.js';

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
    invalid = false,
    describedBy = '',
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
                id={id}
                value={date}
                minDate={minSelectableDate}
                maxDate={maxDate}
                maxYear={maxYear}
                placeholder={placeholder}
                ariaLabel={placeholder}
                disabled={disabled}
                invalid={invalid}
                describedBy={describedBy}
                onChange={onChange}
            />
        </div>
    );
};

export default DateTimePicker;
