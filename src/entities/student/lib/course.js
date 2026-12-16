export const COURSE_OPTIONS = [
    { ui: '1', value: 'FIRST', kind: 'number' },
    { ui: '2', value: 'SECOND', kind: 'number' },
    { ui: '3', value: 'THIRD', kind: 'number' },
    { ui: '4', value: 'FOURTH', kind: 'number' },
    { ui: 'star', value: 'FIFTH', kind: 'star' },
];

export const courseUiLabel = (course) => {
    const fromOptions = COURSE_OPTIONS.find((item) => item.value === course);
    if (fromOptions?.kind === 'star') return '★';
    if (fromOptions) return fromOptions.ui;
    if (course === 'NEW' || course === 'FIFTH') return '★';
    return course || '';
};

export const mapCourseToApiEnum = (course) => {
    const map = {
        1: 'FIRST',
        2: 'SECOND',
        3: 'THIRD',
        4: 'FOURTH',
    };
    return map[course] || null;
};
