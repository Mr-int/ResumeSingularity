import React from "react";
import { Header } from '../../../widgets/app-header/index.js';
import { StudentsList } from '../../../widgets/student-catalog/index.js';

const Students = () => {
    return (
        <>
            <Header />
            <StudentsList />
        </>
    )
}

export default Students;