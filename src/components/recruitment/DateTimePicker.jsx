import BirthDatePicker from '../resumeCreator/StepForm/BirthDatePicker/BirthDatePicker.jsx';

const splitValue = (value) => {
    const text = String(value || '');
    return {
        date: /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : '',
        time: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text) ? text.slice(11, 16) : '',
    };
};

const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'));
const MINUTES = ['00', '15', '30', '45'];

const DateTimePicker = ({ id, value = '', onChange, minDate = '', disabled = false, placeholder = 'Выберите дату' }) => {
    const parts = splitValue(value);
    const update = (date, time) => onChange(date ? `${date}T${time || '09:00'}` : '');
    const [hour = '', minute = ''] = parts.time.split(':');

    return (
        <div className="requestForm__dateTime">
            <BirthDatePicker
                id={`${id}-date`}
                value={parts.date}
                minDate={minDate}
                maxYear={new Date().getFullYear() + 10}
                placeholder={placeholder}
                ariaLabel={placeholder}
                disabled={disabled}
                onChange={(date) => update(date, parts.time)}
            />
            <div className="requestForm__timeField" aria-label="Время">
                <select
                    value={hour}
                    disabled={disabled || !parts.date}
                    onChange={(event) => update(parts.date, `${event.target.value}:${minute || '00'}`)}
                    aria-label="Часы"
                >
                    <option value="">--</option>
                    {HOURS.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
                <span aria-hidden="true">:</span>
                <select
                    id={`${id}-time`}
                    value={minute}
                    disabled={disabled || !parts.date}
                    onChange={(event) => update(parts.date, `${hour || '09'}:${event.target.value}`)}
                    aria-label="Минуты"
                >
                    <option value="">--</option>
                    {MINUTES.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
            </div>
        </div>
    );
};

export default DateTimePicker;
