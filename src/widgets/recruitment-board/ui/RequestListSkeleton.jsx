const RequestListSkeleton = ({ count = 4 }) => (
    <div
        className="requestsPage__skeletonGrid"
        role="status"
        aria-busy="true"
        aria-label="Загрузка заявок"
    >
        <span className="requestsPage__srOnly">Загрузка заявок…</span>
        {Array.from({ length: count }, (_, index) => (
            <div key={index} className="requestsPage__skeletonCard" aria-hidden="true" />
        ))}
    </div>
);

export default RequestListSkeleton;
