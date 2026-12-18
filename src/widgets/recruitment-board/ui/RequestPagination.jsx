const getPageNumbers = (page, totalPages) => {
    const total = Math.max(1, Math.floor(Number(totalPages) || 1));
    const current = Math.min(Math.max(1, Math.floor(Number(page) || 1)), total);
    if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
    if (current <= 4) return [1, 2, 3, 4, 5, 'ellipsis', total];
    if (current >= total - 3) return [1, 'ellipsis', total - 4, total - 3, total - 2, total - 1, total];
    return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total];
};

const RequestPagination = ({ page = 1, totalPages = 1, onChange }) => {
    const total = Math.max(1, Math.floor(Number(totalPages) || 1));
    const current = Math.min(Math.max(1, Math.floor(Number(page) || 1)), total);
    if (total <= 1) return null;
    const pages = getPageNumbers(current, total);

    return (
        <nav className="requestsPage__pagination" aria-label="Пагинация заявок">
            <button
                type="button"
                className="requestsPage__pageButton requestsPage__pageNav"
                disabled={current <= 1}
                onClick={() => onChange?.(current - 1)}
            >
                Назад
            </button>
            <div className="requestsPage__pageList">
                {pages.map((item, index) => (
                    item === 'ellipsis' ? (
                        <span key={`ellipsis-${index}`} className="requestsPage__pageEllipsis" aria-hidden="true">…</span>
                    ) : (
                        <button
                            key={item}
                            type="button"
                            className={`requestsPage__pageButton${item === current ? ' is-active' : ''}`}
                            aria-current={item === current ? 'page' : undefined}
                            aria-label={`Страница ${item}`}
                            onClick={() => {
                                if (item !== current) onChange?.(item);
                            }}
                        >
                            {item}
                        </button>
                    )
                ))}
            </div>
            <button
                type="button"
                className="requestsPage__pageButton requestsPage__pageNav"
                disabled={current >= total}
                onClick={() => onChange?.(current + 1)}
            >
                Вперёд
            </button>
        </nav>
    );
};

export default RequestPagination;
