import { ResponsesIcon } from './icons.jsx';

const RequestsTabs = ({
    active,
    onChange,
    responsesCount = 0,
    requestsLabel = 'Заявки',
    responsesLabel = 'Отклики',
    ariaLabel = 'Раздел заявок',
}) => (
    <nav className="requestsPage__tabs" aria-label={ariaLabel}>
        <button
            type="button"
            className={`requestsPage__tab${active === 'requests' ? ' is-active' : ''}`}
            aria-selected={active === 'requests'}
            onClick={() => onChange('requests')}
        >
            {requestsLabel}
        </button>
        <button
            type="button"
            className={`requestsPage__tab${active === 'responses' ? ' is-active' : ''}`}
            aria-selected={active === 'responses'}
            onClick={() => onChange('responses')}
        >
            <ResponsesIcon />
            {responsesLabel}
            {responsesCount > 0 ? (
                <span className="requestsPage__tabCount">{responsesCount}</span>
            ) : null}
        </button>
    </nav>
);

export default RequestsTabs;
