import React from "react";
import "./MyRequestsFigmaReference.css";

/**
 * Visual reference scaffold for Figma node 11015:13739.
 * Integration contract:
 * - Keep the application's existing page container, global Header, routing and auth.
 * - Replace only the content area with this component's structure/styles.
 * - Wire existing API data, filters, tabs, sorting and create-request handlers.
 * - Do not ship static/mock requests from this scaffold.
 */
export default function MyRequestsFigmaReference({
  activeTab = "requests",
  activeFilter = "all",
  onTabChange,
  onFilterChange,
  onSortChange,
  onCreateRequest,
  children,
}) {
  const filters = [
    ["all", "Все"],
    ["open", "Открытые"],
    ["closed", "Закрытые"],
    ["archive", "Архив"],
  ];

  return (
    <main className="my-requests-figma" data-figma-node="11015:13739">
      <div className="my-requests-figma__heading">
        <h1>Мои заявки</h1>
        <button
          className="my-requests-figma__create"
          type="button"
          onClick={onCreateRequest}
        >
          <img src="/assets/figma-my-requests/icon-create.svg" alt="" />
          <span>Создать заявку</span>
        </button>
      </div>

      <div className="my-requests-figma__tabs" role="tablist">
        <button
          className={activeTab === "requests" ? "is-active" : ""}
          type="button"
          role="tab"
          aria-selected={activeTab === "requests"}
          onClick={() => onTabChange?.("requests")}
        >
          Заявки
        </button>
        <button
          className={activeTab === "responses" ? "is-active" : ""}
          type="button"
          role="tab"
          aria-selected={activeTab === "responses"}
          onClick={() => onTabChange?.("responses")}
        >
          <img src="/assets/figma-my-requests/icon-inbox.svg" alt="" />
          Отклики
        </button>
      </div>

      <div className="my-requests-figma__toolbar">
        <div className="my-requests-figma__filters" role="group" aria-label="Фильтр заявок">
          {filters.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={activeFilter === value ? "is-active" : ""}
              aria-pressed={activeFilter === value}
              onClick={() => onFilterChange?.(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          className="my-requests-figma__sort"
          type="button"
          onClick={onSortChange}
        >
          <img src="/assets/figma-my-requests/icon-sort.svg" alt="" />
          <span>По дате изменения</span>
          <img className="my-requests-figma__sort-arrows" src="/assets/figma-my-requests/icon-sort-arrows.svg" alt="" />
        </button>
      </div>

      <section className="my-requests-figma__content" aria-live="polite">
        {children}
      </section>
    </main>
  );
}
