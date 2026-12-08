import { ResponsesIcon } from './icons.jsx';

const RequestsTabs = ({ active, onChange, responsesCount = 0 }) => (
    <nav className="requestsPage__tabs" aria-label="Раздел заявок">
        <button
            type="button"
            className={`requestsPage__tab${active === 'requests' ? ' is-active' : ''}`}
            aria-selected={active === 'requests'}
            onClick={() => onChange('requests')}
        >
            Заявки
        </button>
        <button
            type="button"
            className={`requestsPage__tab${active === 'responses' ? ' is-active' : ''}`}
            aria-selected={active === 'responses'}
            onClick={() => onChange('responses')}
        >
            <ResponsesIcon />
            Отклики
            {responsesCount > 0 ? (
                <span className="requestsPage__tabCount">{responsesCount}</span>
            ) : null}
        </button>
    </nav>
);

export default RequestsTabs;
