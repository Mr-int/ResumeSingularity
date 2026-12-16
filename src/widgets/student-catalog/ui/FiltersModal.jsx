import React, { useState, useEffect, useRef, useCallback } from "react";
import ReactDOM from "react-dom";
import arrowIcon from '../../../assets/icons/arrow_small.svg';
import { searchCityPage } from '../../../shared/api/cities.js';

export const FiltersModal = ({ showFilters, setShowFilters, onApplyFilters, onResetFilters, initialFilters, isMobile, filterRef, specialties }) => {
    const [selectedCourse, setSelectedCourse] = useState(
        Array.isArray(initialFilters.course) ? initialFilters.course : []
    );
    const [isAdult, setIsAdult] = useState(initialFilters.adult || false);
    const [selectedSpecialty, setSelectedSpecialty] = useState(
        Array.isArray(initialFilters.specialty) ? initialFilters.specialty : []
    );
    const [specialtyDropdownOpen, setSpecialtyDropdownOpen] = useState(false);
    const [selectedCity, setSelectedCity] = useState(
        Array.isArray(initialFilters.city) ? initialFilters.city : []
    );
    const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
    const [cityQuery, setCityQuery] = useState('');
    const [cityRows, setCityRows] = useState([]);
    const [cityPage, setCityPage] = useState(0);
    const [cityTotalPages, setCityTotalPages] = useState(0);
    const [cityLoading, setCityLoading] = useState(false);
    const [cityLoadingMore, setCityLoadingMore] = useState(false);
    const [cityError, setCityError] = useState('');
    const [cityDropdownStyle, setCityDropdownStyle] = useState({});
    const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });

    const filtersRef = useRef(null);
    const specialtyBtnRef = useRef(null);
    const specialtyDropdownRef = useRef(null);
    const cityBtnRef = useRef(null);
    const cityDropdownRef = useRef(null);
    const cityRequest = useRef(0);

    // Список городов рендерится порталом в body: он не должен обрезаться
    // overflow-ом модального контейнера или выходить за край экрана.
    const updateCityDropdownPosition = useCallback(() => {
        const button = cityBtnRef.current;
        if (!button) return;

        const rect = button.getBoundingClientRect();
        const gap = 8;
        const margin = 12;
        const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
        const anchorTop = clamp(rect.top, margin, window.innerHeight - margin);
        const anchorBottom = clamp(rect.bottom, margin, window.innerHeight - margin);
        const width = Math.max(160, Math.min(rect.width, window.innerWidth - margin * 2));
        const left = clamp(rect.left, margin, window.innerWidth - width - margin);
        const spaceBelow = window.innerHeight - anchorBottom - gap - margin;
        const spaceAbove = anchorTop - gap - margin;
        const openUp = spaceBelow < 160 && spaceAbove > spaceBelow;
        const maxHeight = Math.max(80, Math.min(300, openUp ? spaceAbove : spaceBelow));

        setCityDropdownStyle({
            left,
            width,
            maxHeight,
            ...(openUp
                ? { top: 'auto', bottom: Math.max(margin, window.innerHeight - anchorTop + gap) }
                : { top: Math.min(anchorBottom + gap, window.innerHeight - maxHeight - margin), bottom: 'auto' }),
        });
    }, []);

    useEffect(() => {
        if (showFilters && !isMobile && filterRef?.current) {
            const rect = filterRef.current.getBoundingClientRect();
            const dropdownWidth = 474;
            const marginFromEdge = 24;
            let left = rect.left + rect.width / 2 - dropdownWidth / 2;
            left = Math.max(marginFromEdge, left);
            left = Math.min(window.innerWidth - dropdownWidth - marginFromEdge, left);
            setDropdownPosition({
                top: rect.bottom + 12,
                left
            });
        }
    }, [showFilters, isMobile, filterRef]);

    useEffect(() => {
        if (!showFilters) return;
        setSelectedCity(Array.isArray(initialFilters.city) ? initialFilters.city : []);
        setCityDropdownOpen(false);
        setCityQuery('');
    }, [showFilters, initialFilters]);

    // Справочник городов ищём на сервере: пагинация приходит из POST /city/filter.
    useEffect(() => {
        if (!cityDropdownOpen) return undefined;
        const controller = new AbortController();
        const token = ++cityRequest.current;
        setCityLoading(true);
        setCityLoadingMore(false);
        setCityError('');

        const timer = window.setTimeout(async () => {
            try {
                const res = await searchCityPage(
                    { name: cityQuery.trim(), page: 0, size: 20 },
                    { signal: controller.signal },
                );
                if (cityRequest.current !== token) return;
                setCityRows(res.rows);
                setCityPage(0);
                setCityTotalPages(res.totalPages);
            } catch (err) {
                if (controller.signal.aborted || cityRequest.current !== token) return;
                setCityRows([]);
                setCityPage(0);
                setCityTotalPages(0);
                setCityError(err?.message || 'Не удалось загрузить города');
            } finally {
                if (cityRequest.current === token) setCityLoading(false);
            }
        }, 300);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
            cityRequest.current += 1;
        };
    }, [cityDropdownOpen, cityQuery]);

    useEffect(() => {
        if (!cityDropdownOpen) return undefined;
        updateCityDropdownPosition();

        const handleViewportChange = () => updateCityDropdownPosition();
        window.addEventListener('resize', handleViewportChange);
        document.addEventListener('scroll', handleViewportChange, true);

        return () => {
            window.removeEventListener('resize', handleViewportChange);
            document.removeEventListener('scroll', handleViewportChange, true);
        };
    }, [cityDropdownOpen, updateCityDropdownPosition]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (specialtyDropdownOpen &&
                specialtyBtnRef.current &&
                !specialtyBtnRef.current.contains(event.target) &&
                specialtyDropdownRef.current &&
                !specialtyDropdownRef.current.contains(event.target)) {
                setSpecialtyDropdownOpen(false);
            }
            if (cityDropdownOpen &&
                cityBtnRef.current &&
                !cityBtnRef.current.contains(event.target) &&
                cityDropdownRef.current &&
                !cityDropdownRef.current.contains(event.target)) {
                setCityDropdownOpen(false);
            }
        };

        const handleEscape = (event) => {
            if (event.key === 'Escape') {
                if (cityDropdownOpen) {
                    setCityDropdownOpen(false);
                } else if (specialtyDropdownOpen) {
                    setSpecialtyDropdownOpen(false);
                } else if (showFilters) {
                    setShowFilters(false);
                }
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEscape);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, [showFilters, specialtyDropdownOpen, cityDropdownOpen, setShowFilters]);

    const handleSpecialtySelect = (specialty) => {
        setSelectedSpecialty((prev) => {
            const exists = prev.some((item) => item.id === specialty.id);
            if (exists) return prev.filter((item) => item.id !== specialty.id);
            return [...prev, specialty];
        });
    };

    const handleSpecialtyClick = (e) => {
        e.stopPropagation();
        setSpecialtyDropdownOpen(!specialtyDropdownOpen);
    };

    const handleCourseClick = (course) => {
        setSelectedCourse((prev) =>
            prev.includes(course) ? prev.filter((c) => c !== course) : [...prev, course]
        );
    };

    const handleCityClick = (e) => {
        e.stopPropagation();
        if (!cityDropdownOpen) updateCityDropdownPosition();
        setCityDropdownOpen((prev) => !prev);
        setSpecialtyDropdownOpen(false);
    };

    const handleCitySelect = (city) => {
        setSelectedCity((prev) => {
            const exists = prev.some((item) => Number(item.id) === city.id);
            if (exists) return prev.filter((item) => Number(item.id) !== city.id);
            return [...prev, city];
        });
    };

    const loadMoreCities = async () => {
        if (cityLoading || cityLoadingMore || cityPage + 1 >= cityTotalPages) return;
        const token = cityRequest.current;
        const name = cityQuery.trim();
        const nextPage = cityPage + 1;
        setCityLoadingMore(true);

        try {
            const res = await searchCityPage({ name, page: nextPage, size: 20 });
            if (cityRequest.current !== token) return;
            setCityRows((prev) => {
                const seen = new Set(prev.map((item) => item.id));
                return [...prev, ...res.rows.filter((item) => !seen.has(item.id))];
            });
            setCityPage(res.page);
            setCityTotalPages(res.totalPages);
        } catch (err) {
            if (cityRequest.current !== token) return;
            setCityError(err?.message || 'Не удалось загрузить города');
        } finally {
            if (cityRequest.current === token) setCityLoadingMore(false);
        }
    };

    const handleApply = () => {
        onApplyFilters({
            course: selectedCourse,
            adult: isAdult,
            specialty: selectedSpecialty,
            city: selectedCity
        });
    };

    const handleReset = () => {
        setSelectedCourse([]);
        setIsAdult(false);
        setSelectedSpecialty([]);
        setSelectedCity([]);
        setSpecialtyDropdownOpen(false);
        setCityDropdownOpen(false);
        setCityQuery('');
        onResetFilters();
    };

    if (!showFilters) return null;

    const filterContent = (
        <>
            <div className="filter-section">
                <h3 className="section-title">Курс</h3>
                <div className="course-buttons">
                    {["1", "2", "3", "4"].map((course) => (
                        <button
                            key={course}
                            className={`course-btn course-btn--${course} ${selectedCourse.includes(course) ? 'active' : ''}`}
                            onClick={(e) => { e.stopPropagation(); handleCourseClick(course); }}
                        >
                            {course}
                        </button>
                    ))}
                </div>
            </div>

            <div className="filter-section">
                <h3 className="section-title">Возраст</h3>
                <div
                    className="checkbox-container"
                    onClick={(e) => { e.stopPropagation(); setIsAdult(!isAdult); }}
                >
                    <div className={`custom-checkbox ${isAdult ? 'checked' : ''}`}>
                        <span className="checkbox-tick">✓</span>
                    </div>
                    <span className="checkbox-label">Старше 18 лет</span>
                </div>
            </div>

            <div className="filter-section filter-section--specialty">
                <div className="specialty-select">
                    <button
                        ref={specialtyBtnRef}
                        className={`specialty-btn ${specialtyDropdownOpen ? 'active' : ''}`}
                        onClick={handleSpecialtyClick}
                    >
                        <span className="specialty-btn__text">
                            {selectedSpecialty.length > 0
                                ? `Специальности: ${selectedSpecialty.length}`
                                : "Специальность"}
                        </span>
                        <img src={arrowIcon} alt="" className="specialty-btn__arrow" />
                    </button>
                    <div
                        ref={specialtyDropdownRef}
                        className={`specialty-dropdown ${specialtyDropdownOpen ? 'open' : ''}`}
                    >
                        {specialties.map((specialty) => (
                            <div
                                key={specialty.id}
                                className={`specialty-option ${selectedSpecialty.some((item) => item.id === specialty.id) ? 'selected' : ''}`}
                                onClick={(e) => { e.stopPropagation(); handleSpecialtySelect(specialty); }}
                            >
                                {specialty.name}
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="filter-section filter-section--city">
                <div className="specialty-select">
                    <button
                        ref={cityBtnRef}
                        className={`specialty-btn ${cityDropdownOpen ? 'active' : ''}`}
                        onClick={handleCityClick}
                    >
                        <span className="specialty-btn__text">
                            {selectedCity.length > 0
                                ? `Города: ${selectedCity.length}`
                                : "Город"}
                        </span>
                        <img src={arrowIcon} alt="" className="specialty-btn__arrow" />
                    </button>
                </div>
            </div>

            {cityDropdownOpen && ReactDOM.createPortal(
                <div
                    ref={cityDropdownRef}
                    className={`specialty-dropdown city-dropdown open ${isMobile ? '' : 'city-dropdown--light'}`}
                    style={cityDropdownStyle}
                    onClick={(e) => e.stopPropagation()}
                >
                    <input
                        type="text"
                        className="city-search"
                        placeholder="Поиск города"
                        value={cityQuery}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => { e.stopPropagation(); setCityQuery(e.target.value); }}
                    />
                    {cityLoading && <div className="city-status">Загрузка городов…</div>}
                    {!cityLoading && cityError && (
                        <div className="city-status city-status--error">{cityError}</div>
                    )}
                    {!cityLoading && !cityError && cityRows.length === 0 && (
                        <div className="city-status">Города не найдены</div>
                    )}
                    {cityRows.map((city) => {
                        const selected = selectedCity.some((item) => Number(item.id) === city.id);
                        return (
                            <div
                                key={city.id}
                                className={`specialty-option ${selected ? 'selected' : ''}`}
                                onClick={(e) => { e.stopPropagation(); handleCitySelect(city); }}
                            >
                                {city.name}
                            </div>
                        );
                    })}
                    {!cityLoading && !cityError && cityPage + 1 < cityTotalPages && (
                        <button
                            type="button"
                            className="city-load-more"
                            onClick={(e) => { e.stopPropagation(); loadMoreCities(); }}
                            disabled={cityLoadingMore}
                        >
                            {cityLoadingMore ? 'Загрузка…' : 'Показать ещё'}
                        </button>
                    )}
                </div>,
                document.body
            )}

            <div className="action-buttons">
                <button className="action-btn apply-btn" onClick={(e) => { e.stopPropagation(); handleApply(); setShowFilters(false); }}>
                    <span className="apply-btn__text">Принять</span>
                </button>
                <button className="action-btn reset-btn" onClick={(e) => { e.stopPropagation(); handleReset(); setShowFilters(false); }}>
                    Отмена
                </button>
            </div>
        </>
    );

    if (isMobile) {
        return ReactDOM.createPortal(
            <div
                className="filters-overlay"
                onClick={() => { setShowFilters(false); setSpecialtyDropdownOpen(false); setCityDropdownOpen(false); }}
            >
                <div className="filters-container" ref={filtersRef} onClick={(e) => e.stopPropagation()}>
                    {filterContent}
                </div>
            </div>,
            document.body
        );
    }

    return ReactDOM.createPortal(
        <div
            className="filters-overlay filters-overlay--dropdown"
            onClick={() => { setShowFilters(false); setSpecialtyDropdownOpen(false); setCityDropdownOpen(false); }}
        >
            <div
                className="filters-dropdown"
                style={{ top: dropdownPosition.top, left: dropdownPosition.left }}
                ref={filtersRef}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="filters-dropdown__triangle" />
                <div className="filters-container filters-container--dropdown">
                    {filterContent}
                </div>
            </div>
        </div>,
        document.body
    );
};
export default FiltersModal;
