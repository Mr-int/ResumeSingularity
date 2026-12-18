import { useState } from 'react';

/** Картинка аватара с откатом на переданный fallback (инициалы/заглушка) при ошибке загрузки. */
const AvatarImage = ({ src, alt = '', className, fallback = null }) => {
    const [failedSrc, setFailedSrc] = useState(null);

    if (!src || failedSrc === src) return fallback;

    return (
        <img
            className={className}
            src={src}
            alt={alt}
            onError={() => setFailedSrc(src)}
        />
    );
};

export default AvatarImage;
