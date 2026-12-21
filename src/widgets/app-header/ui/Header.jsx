import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import './header.css';
import Logo from './Logo/Logo.jsx';
import NavButton from './NavButton/NavButton.jsx';
import IconButton from './IconButton/IconButton.jsx';
import Avatar from './Avatar/Avatar.jsx';
import chatsIco from '../../../assets/icons/chatsIco.svg';
import { getImageUrl } from '../../../shared/api/imageUrl.js';
import { getRecruiterMe } from '../../../entities/recruiter/index.js';
import { getStudentMe } from '../../../entities/student/index.js';
import { AUTH_CHANGE_EVENT, fetchAuthMe, fetchAuthMeRole, getStoredRole, isAuthenticated } from '../../../entities/session/index.js';
import { logoutAndNavigate } from '../../../features/auth-logout/index.js';
import { hasStudentProfilePhoto } from '../../../entities/student/index.js';

const NAV_DEFS = [
    { id: 'career', label: 'Центр карьеры', path: '/' },
    { id: 'students', label: 'Студенты', path: '/students', recruiterOnly: true },
    { id: 'projects', label: 'Проекты', path: '/projects' },
    { id: 'requests', label: 'Заявки', path: '/recruitment-requests', authOnly: true },
    { id: 'resume', label: 'Резюме', path: '/profile' },
    { id: 'vacancies', label: 'Вакансии', path: null, studentOnly: true },
];

// Состав и порядок пунктов навигации для авторизованных ролей.
// Переход на лендинг у партнёра — только через логотип.
const ROLE_NAV_IDS = {
    RECRUITER: ['requests', 'students', 'projects'],
    STUDENT: ['resume', 'requests', 'projects'],
};

const navIdFromLocation = (pathname, hash) => {
    // ЛК студента (/profile) и просмотр резюме (/profile/:id) — активен «Резюме»
    if (pathname === '/profile' || /^\/profile\/[^/]+/.test(pathname)) return 'resume';

    // Создание / редактирование — ни один пункт не активен
    if (pathname.startsWith('/resume/create') || pathname.startsWith('/plug')) return null;

    if (pathname === '/students') return 'students';
    if (pathname === '/projects' || pathname.startsWith('/projects/')) return 'projects';
    if (pathname === '/recruitment-requests' || pathname.startsWith('/recruitment-requests/')) return 'requests';
    if (pathname === '/' && hash === '#projects') return 'projects';
    if (pathname === '/') return 'career';

    return null;
};

const Header = ({
    navItems,
    activeNavId: activeNavIdProp,
    onNavChange,
    /** Вакансии доступны только когда резюме заполнено до конца */
    resumeComplete = false,
    onMessagesClick,
    avatarSrc,
}) => {
    const navigate = useNavigate();
    const location = useLocation();

    const isAuthed = isAuthenticated();
    // localStorage — только кэш; источник роли — серверный GET /auth/me.
    const [role, setRole] = useState(() => (isAuthenticated() ? getStoredRole() : null));
    const isRecruiter = role === 'RECRUITER';
    const isStudent = role === 'STUDENT';

    const routeActiveId = navIdFromLocation(location.pathname, location.hash);

    const roleRequest = useRef(0);

    useEffect(() => {
        let cancelled = false;

        const isCurrent = (token) => !cancelled && roleRequest.current === token && isAuthenticated();

        // Старый ответ не должен вернуть роль после логаута или входа другого пользователя.
        const refreshRole = async () => {
            const token = ++roleRequest.current;
            if (!isAuthenticated()) {
                if (!cancelled && roleRequest.current === token) setRole(null);
                return;
            }
            try {
                const serverRole = await fetchAuthMeRole();
                if (isCurrent(token)) setRole(serverRole || getStoredRole());
            } catch {
                // Сервер недоступен — используем кэш, но не делаем вид, что роль подтверждена.
                if (isCurrent(token)) setRole(getStoredRole());
            }
        };

        const loadRole = async () => {
            const token = ++roleRequest.current;
            if (!isAuthenticated()) {
                if (!cancelled && roleRequest.current === token) setRole(null);
                return;
            }
            try {
                // Источник роли — серверный GET /auth/me через fetchAuthMe; кэш обновляется
                // без повторного AUTH_CHANGE_EVENT, чтобы не зациклить слушатель.
                await fetchAuthMe({ notify: false });
                if (isCurrent(token)) setRole(getStoredRole());
            } catch {
                if (isCurrent(token)) setRole(getStoredRole());
            }
        };

        loadRole();
        window.addEventListener(AUTH_CHANGE_EVENT, refreshRole);
        window.addEventListener('storage', refreshRole);
        return () => {
            cancelled = true;
            window.removeEventListener(AUTH_CHANGE_EVENT, refreshRole);
            window.removeEventListener('storage', refreshRole);
        };
    }, []);

    const [loadedAvatarSrc, setLoadedAvatarSrc] = useState(null);
    const [avatarExpanded, setAvatarExpanded] = useState(false);

    const [profileUser, setProfileUser] = useState({
        firstName: '',
        lastName: '',
        roleLabel: '',
    });

    // Активный пункт только из роута (или явного пропа). Без локального «залипания».
    const currentActive = activeNavIdProp !== undefined ? activeNavIdProp : routeActiveId;
    const displayAvatarSrc = avatarSrc || loadedAvatarSrc;

    useEffect(() => {
        setAvatarExpanded(false);

        if (!isAuthenticated()) {
            setLoadedAvatarSrc(null);
            setProfileUser({ firstName: '', lastName: '', roleLabel: '' });
            return undefined;
        }

        let cancelled = false;

        const loadAvatar = async () => {
            const tryStudent = async () => {
                const me = await getStudentMe();

                if (cancelled) return true;

                setProfileUser({
                    firstName: me.firstName || '',
                    lastName: me.lastName || '',
                    roleLabel: 'Студент',
                });

                if (!avatarSrc && hasStudentProfilePhoto(me)) {
                    setLoadedAvatarSrc(
                        getImageUrl(me.imagePath || me.image || me.photo || me.avatar)
                    );
                } else if (!avatarSrc) {
                    setLoadedAvatarSrc(null);
                }

                return true;
            };

            const tryRecruiter = async () => {
                const me = await getRecruiterMe();

                if (cancelled) return true;

                setProfileUser({
                    firstName: me.firstName || '',
                    lastName: me.lastName || '',
                    roleLabel: 'Партнер',
                });

                if (!avatarSrc) {
                    const path = me?.imagePath || me?.image || me?.photo || me?.avatar;
                    setLoadedAvatarSrc(path ? getImageUrl(path) : null);
                }

                return true;
            };

            try {
                // Сначала свой /me по роли — меньше «чужих» 401, которые раньше выбивали сессию
                if (role === 'RECRUITER') {
                    try {
                        await tryRecruiter();
                        return;
                    } catch {
                        /* fallback ниже */
                    }

                    try {
                        await tryStudent();
                        return;
                    } catch {
                        /* empty */
                    }
                } else {
                    try {
                        await tryStudent();
                        return;
                    } catch {
                        /* fallback ниже */
                    }

                    try {
                        await tryRecruiter();
                        return;
                    } catch {
                        /* empty */
                    }
                }

                if (!cancelled) {
                    setLoadedAvatarSrc(null);
                    setProfileUser({ firstName: '', lastName: '', roleLabel: '' });
                }
            } catch {
                if (!cancelled) {
                    setLoadedAvatarSrc(null);
                    setProfileUser({ firstName: '', lastName: '', roleLabel: '' });
                }
            }
        };

        loadAvatar();

        return () => {
            cancelled = true;
        };
    }, [avatarSrc, location.pathname, role]);

    const items = useMemo(() => {
        const source = navItems || NAV_DEFS;
        const roleNavIds = ROLE_NAV_IDS[role];

        const filtered = roleNavIds
            ? roleNavIds
                .map((id) => source.find((item) => item.id === id))
                .filter(Boolean)
            : source.filter((item) => {
                if (item.authOnly && !isAuthed) return false;
                // «Студенты» — раздел партнёра, остальным ролям не показываем
                if (item.recruiterOnly && !isRecruiter) return false;
                // «Вакансии» — студенческий раздел: партнёру не показываем
                if (item.studentOnly && isRecruiter) return false;
                // Партнёру профиль доступен из меню аватара, а не из основной навигации
                if (item.id === 'resume' && isRecruiter) return false;
                return true;
            });

        return filtered
            .map((item) => {
                const isVacancies = item.id === 'vacancies';

                const disabled = isVacancies
                    ? !resumeComplete
                    : Boolean(item.disabled);

                let label = item.label;
                // Только для партнёра: на лендинге и внутренних страницах один и тот же пункт «Центр работодателя».
                // Студенческий Header сохраняет прежние подписи и пункты.
                if (isRecruiter && item.id === 'requests') label = 'Мои заявки';
                if (isStudent && item.id === 'resume') label = 'Мое резюме';
                if (isStudent && item.id === 'requests') label = 'Предложения';

                return {
                    ...item,
                    label,
                    active: item.id === currentActive,
                    disabled,
                };
            });
    }, [navItems, currentActive, resumeComplete, isAuthed, isRecruiter, isStudent, role]);

    const goAuthed = (path) => {
        if (isAuthenticated()) {
            navigate(path);
            return;
        }

        navigate('/login', { state: { from: path } });
    };

    const defaultNavigate = (item) => {
        if (item.id === 'career') {
            navigate('/');
            return;
        }

        if (item.id === 'students') {
            goAuthed('/students');
            return;
        }

        if (item.id === 'projects') {
            goAuthed('/projects');
            return;
        }

        if (item.id === 'requests') {
            goAuthed('/recruitment-requests');
            return;
        }

        if (item.id === 'resume') {
            goAuthed('/profile');
        }
    };

    const handleNavClick = (event, item) => {
        if (item.disabled) {
            event.preventDefault();
            return;
        }

        onNavChange?.(item.id);

        if (item.onClick) {
            item.onClick(event);
            return;
        }

        defaultNavigate(item);
    };

    const handleMessages = () => {
        if (onMessagesClick) {
            onMessagesClick();
            return;
        }

        goAuthed('/chats');
    };

    const handleAvatar = (action) => {
        if (action?.type === 'collapse') {
            setAvatarExpanded(false);
            return;
        }

        if (action?.type === 'expand') {
            setAvatarExpanded(true);
        }
    };

    const handleAvatarMenu = async (actionId) => {
        setAvatarExpanded(false);

        if (actionId === 'account') {
            goAuthed('/profile');
            return;
        }

        if (actionId === 'bug') {
            window.location.href = 'mailto:support@resumesingularity.ru?subject=Нашли%20ошибку';
            return;
        }

        if (actionId === 'logout') {
            await logoutAndNavigate(navigate);
        }
    };

    return (
        <header className="studentCreatorHeader">
            <div className="studentCreatorHeader__inner">
                <Logo />

                <nav className="studentCreatorHeader__nav">
                    {items.map((item) => (
                        <NavButton
                            key={item.id}
                            active={item.active}
                            disabled={item.disabled}
                            variant={item.id === 'career' ? 'career' : item.id === 'requests' ? 'requests' : ''}
                            onClick={(event) => handleNavClick(event, item)}
                        >
                            {item.label}
                        </NavButton>
                    ))}
                </nav>

                <div className="studentCreatorHeader__actions">
                    {isAuthenticated() ? (
                        <>
                            <IconButton ariaLabel="Чаты" onClick={handleMessages}>
                                <img
                                    src={chatsIco}
                                    alt=""
                                    className="studentCreatorHeader__chatsIco"
                                    width={20}
                                    height={18}
                                />
                            </IconButton>

                            <Avatar
                                src={displayAvatarSrc}
                                onClick={handleAvatar}
                                onMenuAction={handleAvatarMenu}
                                showAccount
                                alt="Профиль"
                                expanded={avatarExpanded}
                                firstName={profileUser.firstName}
                                lastName={profileUser.lastName}
                                roleLabel={profileUser.roleLabel}
                            />
                        </>
                    ) : (
                        <div className="studentCreatorHeader__authBtns">
                            <button
                                type="button"
                                className="studentCreatorHeader__loginBtn studentCreatorHeader__loginBtn--register"
                                onClick={() => navigate('/registration', { state: { from: location.pathname } })}
                            >
                                Регистрация
                            </button>

                            <button
                                type="button"
                                className="studentCreatorHeader__loginBtn studentCreatorHeader__loginBtn--login"
                                onClick={() => navigate('/login', { state: { from: location.pathname } })}
                            >
                                Войти
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Header;
