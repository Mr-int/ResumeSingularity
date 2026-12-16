import React, { useState, useEffect, useRef, useCallback } from "react";
import "./studentsList.css";
import searchIcon from '../../../assets/icons/searchIcon.svg';
import filterIcon from '../../../assets/icons/filterIcon.svg';
import StudentsListCard from './StudentsListCard/StudentsListCard.jsx';
import { filterStudentCardsPage, getAllSpecialities } from '../../../entities/student/index.js';
import { STUDENTS_PER_PAGE, MAX_VISIBLE_PAGES, buildStudentFilterReq, fetchAllCardPages } from '../model/catalogFilters.js';
import FiltersModal from './FiltersModal.jsx';

const StudentsList = () => {
    const [allStudents, setAllStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchExpanded, setSearchExpanded] = useState(false);
    const [filterExpanded, setFilterExpanded] = useState(false);
    const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
    const [showFilters, setShowFilters] = useState(false);
    const [specialties, setSpecialties] = useState([]);
    const [currentFilters, setCurrentFilters] = useState({
        course: [],
        adult: false,
        specialty: [],
        city: [],
        searchQuery: "" // Добавляем searchQuery в фильтры
    });
    const [tempSearchQuery, setTempSearchQuery] = useState(""); // Для временного хранения значения в поле ввода
    const [currentPage, setCurrentPage] = useState(1);

    const searchRef = useRef(null);
    const filterRef = useRef(null);
    const searchInputRef = useRef(null);
    const requestGeneration = useRef(0);

    /** Каталог: только POST /student/cardsFilter. Состояние меняет только актуальный запрос. */
    const fetchFilteredStudents = useCallback(async (filters) => {
        const filterData = buildStudentFilterReq(filters);
        return fetchAllCardPages(
            (req, pageable) => filterStudentCardsPage(req, pageable, { skipAuthRedirect: true }),
            filterData,
        );
    }, []);

    useEffect(() => {
        const loadSpecialities = async () => {
            try {
                const data = await getAllSpecialities();
                const normalized = data
                    .map((item) => ({
                        id: String(item.id),
                        name: item.name || item.specialityName || `Специальность ${item.id}`
                    }))
                    .filter((item) => item.id && item.name)
                    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
                setSpecialties(normalized);
            } catch (err) {
                console.error('Failed to load specialities:', err);
                setSpecialties([]);
            }
        };

        loadSpecialities();
    }, []);

    // Загрузка каталога: только cardsFilter, один раз на набор фильтров.
    // Устаревший ответ не должен менять список, ошибку или индикатор загрузки.
    useEffect(() => {
        const token = requestGeneration.current + 1;
        requestGeneration.current = token;
        setLoading(true);
        setError(null);

        fetchFilteredStudents(currentFilters)
            .then((data) => {
                if (requestGeneration.current === token) setAllStudents(data);
            })
            .catch((err) => {
                console.error('Failed to fetch filtered students:', err);
                if (requestGeneration.current !== token) return;
                setAllStudents([]);
                if (err?.status !== 403) setError(err.message);
            })
            .finally(() => {
                if (requestGeneration.current === token) setLoading(false);
            });

        return () => {
            requestGeneration.current += 1;
        };
    }, [currentFilters, fetchFilteredStudents]);

    useEffect(() => {
        setCurrentPage(1);
    }, [currentFilters]);

    useEffect(() => {
        const nextTotalPages = Math.max(1, Math.ceil(allStudents.length / STUDENTS_PER_PAGE));
        setCurrentPage((prev) => Math.min(prev, nextTotalPages));
    }, [allStudents]);

    // Обработчик изменения размеров окна
    useEffect(() => {
        const handleResize = () => {
            const mobile = window.innerWidth <= 768;
            setIsMobile(mobile);
            if (!mobile) {
                setSearchExpanded(false);
                setFilterExpanded(false);
            }
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Обработчик кликов вне элементов поиска/фильтра
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (isMobile) {
                if (searchExpanded && searchRef.current && !searchRef.current.contains(event.target)) {
                    setSearchExpanded(false);
                }
                if (filterExpanded && filterRef.current && !filterRef.current.contains(event.target)) {
                    setFilterExpanded(false);
                }
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isMobile, searchExpanded, filterExpanded]);

    const handleSearchClick = () => {
        if (isMobile) {
            setSearchExpanded(!searchExpanded);
            if (!searchExpanded) {
                setFilterExpanded(false);
                setTimeout(() => {
                    if (searchInputRef.current) {
                        searchInputRef.current.focus();
                    }
                }, 100);
            }
        }
    };

    const handleSearchChange = (e) => {
        setTempSearchQuery(e.target.value); // Сохраняем во временное состояние
    };

    const handleSearchKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            // Применяем поиск только при нажатии Enter
            setCurrentFilters(prev => ({
                ...prev,
                searchQuery: tempSearchQuery
            }));
            if (isMobile) {
                setSearchExpanded(false);
            }
        }
    };

    const handleSearchSubmit = () => {
        // Применяем поиск при клике на иконку
        setCurrentFilters(prev => ({
            ...prev,
            searchQuery: tempSearchQuery
        }));
        if (isMobile) {
            setSearchExpanded(false);
        }
    };

    const handleFilterClick = () => {
        if (isMobile) {
            // На телефоне фильтр открывает нижнюю панель и не превращает кнопку в "десктопный" вариант
            setFilterExpanded(false);
            setSearchExpanded(false);
            setShowFilters(true);
            return;
        }

        setShowFilters(!showFilters);
    };

    const handleApplyFilters = (filters) => {
        console.log('[ACTION] Applying filters:', filters);
        setCurrentFilters(prev => ({
            ...prev,
            ...filters,
            searchQuery: prev.searchQuery // Сохраняем текущий поисковый запрос
        }));
    };

    const handleResetFilters = () => {
        console.log('[ACTION] Resetting filters');
        setCurrentFilters({
            course: [],
            adult: false,
            specialty: [],
            city: [],
            searchQuery: ""
        });
        setTempSearchQuery("");
    };

    const clearSearch = () => {
        setCurrentFilters(prev => ({
            ...prev,
            searchQuery: ""
        }));
        setTempSearchQuery("");
        if (searchInputRef.current) {
            searchInputRef.current.focus();
        }
    };

    if (loading) {
        return (
            <div className="appRouteLoader" aria-label="Загрузка страницы студентов">
                <div className="appRouteLoader__spinner"></div>
            </div>
        );
    }

    if (error) {
        return (
            <section className="studentsList-section">
                <div className="studentsList">
                    <p style={{color: '#fff', textAlign: 'center', fontFamily: 'StratosSemiLight'}}>Ошибка загрузки: {error}</p>
                </div>
            </section>
        );
    }

    const hasActiveFilters =
        (Array.isArray(currentFilters.course) && currentFilters.course.length > 0) ||
        currentFilters.adult ||
        (Array.isArray(currentFilters.specialty) && currentFilters.specialty.length > 0) ||
        (Array.isArray(currentFilters.city) && currentFilters.city.length > 0) ||
        currentFilters.searchQuery;
    // Список каталога — все карточки с API; placeholder-аватар рисует StudentsListCard
    const visibleStudents = allStudents;
    const totalPages = Math.max(1, Math.ceil(visibleStudents.length / STUDENTS_PER_PAGE));
    const safeCurrentPage = Math.min(currentPage, totalPages);
    const pageStartIndex = (safeCurrentPage - 1) * STUDENTS_PER_PAGE;
    const paginatedStudents = visibleStudents.slice(pageStartIndex, pageStartIndex + STUDENTS_PER_PAGE);

    const getVisiblePages = () => {
        if (totalPages <= MAX_VISIBLE_PAGES) {
            return Array.from({ length: totalPages }, (_, index) => index + 1);
        }

        const halfWindow = Math.floor(MAX_VISIBLE_PAGES / 2);
        let startPage = safeCurrentPage - halfWindow;
        let endPage = safeCurrentPage + halfWindow;

        if (startPage < 1) {
            startPage = 1;
            endPage = MAX_VISIBLE_PAGES;
        }

        if (endPage > totalPages) {
            endPage = totalPages;
            startPage = totalPages - MAX_VISIBLE_PAGES + 1;
        }

        return Array.from({ length: endPage - startPage + 1 }, (_, index) => startPage + index);
    };

    const visiblePages = getVisiblePages();
    const showLeftEllipsis = visiblePages[0] > 1;
    const showRightEllipsis = visiblePages[visiblePages.length - 1] < totalPages;

    const goToPage = (page) => {
        if (page < 1 || page > totalPages) return;
        setCurrentPage(page);
    };

    return (
        <section className="studentsList-section">
            <div className="studentsList">
                <header className="studentsList__header">
                    <div className="studentsList__top-row">
                        <div
                            ref={searchRef}
                            className={`studentsList__search-wrapper ${searchExpanded ? 'expanded' : ''}`}
                            onClick={handleSearchClick}
                        >
                            <div
                                className="studentsList__search-icon"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleSearchSubmit();
                                }}
                                style={{ cursor: 'pointer' }}
                            >
                                <img src={searchIcon} alt="search"/>
                            </div>
                            <input
                                ref={searchInputRef}
                                type="text"
                                className="studentsList__search"
                                placeholder="Профессия / Стэк ..."
                                autoFocus={searchExpanded}
                                value={tempSearchQuery}
                                onChange={handleSearchChange}
                                onKeyDown={handleSearchKeyDown}
                                onBlur={() => {
                                    // При потере фокуса можно применить поиск, если нужно
                                    // или просто сохранить значение в temp
                                }}
                            />
                            {tempSearchQuery && (
                                <div
                                    className="clear-search"
                                    onClick={(e) => { e.stopPropagation(); clearSearch(); }}
                                    style={{
                                        position: 'absolute',
                                        right: '20px',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        cursor: 'pointer',
                                        color: '#fff',
                                        fontSize: '20px',
                                        width: '20px',
                                        height: '20px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}
                                >
                                    ×
                                </div>
                            )}
                        </div>
                        <h2 className="studentsList__title">Студенты</h2>
                        <button
                            ref={filterRef}
                            className={`studentsList__filter ${filterExpanded ? 'expanded' : ''} ${hasActiveFilters ? 'has-filters' : ''} ${showFilters ? 'studentsList__filter--open' : ''}`}
                            onClick={handleFilterClick}
                        >
                            <span>Фильтр</span>
                            <img src={filterIcon} alt="filter"/>
                            {hasActiveFilters && (
                                <span className="filter-badge"></span>
                            )}
                        </button>
                    </div>

                    {hasActiveFilters && (
                        <div className="active-filters">
                            {Array.isArray(currentFilters.course) && currentFilters.course.length > 0 && (
                                <div className="active-filter-tag">
                                    Курс: {currentFilters.course.join(", ")}
                                </div>
                            )}
                            {currentFilters.adult && (
                                <div className="active-filter-tag">
                                    Старше 18 лет
                                </div>
                            )}
                            {Array.isArray(currentFilters.specialty) && currentFilters.specialty.length > 0 && (
                                <div className="active-filter-tag">
                                    Спец.: {currentFilters.specialty.map((item) => item.name).join(", ")}
                                </div>
                            )}
                            {Array.isArray(currentFilters.city) && currentFilters.city.length > 0 && (
                                <div className="active-filter-tag">
                                    Города: {currentFilters.city.map((item) => item.name).join(", ")}
                                </div>
                            )}
                            {currentFilters.searchQuery && (
                                <div className="active-filter-tag">
                                    Поиск: "{currentFilters.searchQuery}"
                                </div>
                            )}
                            <button
                                className="clear-all-filters"
                                onClick={handleResetFilters}
                            >
                                Сбросить все
                            </button>
                        </div>
                    )}
                </header>

                <div className="studentsList__cardsWrapper">
                    {visibleStudents.length > 0 ? (
                        paginatedStudents.map((student) => (
                            <StudentsListCard key={student.id} student={student} />
                        ))
                    ) : (
                        <div className="no-results-message">
                            {hasActiveFilters
                                ? "Студенты по заданным критериям не найдены"
                                : "Студенты не найдены"}
                            <br />
                            {hasActiveFilters && (
                                <button
                                    onClick={handleResetFilters}
                                    style={{
                                        marginTop: '20px',
                                        background: 'transparent',
                                        border: '1px solid #fff',
                                        color: '#fff',
                                        padding: '10px 20px',
                                        borderRadius: '25px',
                                        cursor: 'pointer',
                                        fontFamily: 'StratosSemiLight',
                                        fontSize: '16px'
                                    }}
                                >
                                    Сбросить фильтры
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {visibleStudents.length > 0 && totalPages > 1 && (
                    <div className="studentsList__pagination" aria-label="Пагинация студентов">
                        <button
                            type="button"
                            className="studentsList__paginationBtn"
                            onClick={() => goToPage(safeCurrentPage - 1)}
                            disabled={safeCurrentPage === 1}
                        >
                            Назад
                        </button>

                        <div className="studentsList__paginationPages">
                            {showLeftEllipsis && (
                                <>
                                    <button
                                        type="button"
                                        className={`studentsList__pageNumber ${safeCurrentPage === 1 ? 'active' : ''}`}
                                        onClick={() => goToPage(1)}
                                    >
                                        1
                                    </button>
                                    <span className="studentsList__paginationEllipsis" aria-hidden="true">...</span>
                                </>
                            )}

                            {visiblePages.map((page) => (
                                <button
                                    key={page}
                                    type="button"
                                    className={`studentsList__pageNumber ${page === safeCurrentPage ? 'active' : ''}`}
                                    onClick={() => goToPage(page)}
                                >
                                    {page}
                                </button>
                            ))}

                            {showRightEllipsis && (
                                <>
                                    <span className="studentsList__paginationEllipsis" aria-hidden="true">...</span>
                                    <button
                                        type="button"
                                        className={`studentsList__pageNumber ${safeCurrentPage === totalPages ? 'active' : ''}`}
                                        onClick={() => goToPage(totalPages)}
                                    >
                                        {totalPages}
                                    </button>
                                </>
                            )}
                        </div>

                        <button
                            type="button"
                            className="studentsList__paginationBtn"
                            onClick={() => goToPage(safeCurrentPage + 1)}
                            disabled={safeCurrentPage === totalPages}
                        >
                            Вперед
                        </button>
                    </div>
                )}
            </div>

            <FiltersModal
                showFilters={showFilters}
                setShowFilters={setShowFilters}
                onApplyFilters={handleApplyFilters}
                onResetFilters={handleResetFilters}
                initialFilters={currentFilters}
                isMobile={isMobile}
                filterRef={filterRef}
                specialties={specialties}
            />
        </section>
    )
}

export default StudentsList;