import { patchStudentMe, uploadStudentPhoto } from '../../../entities/student/index.js';
import { createExperience, createInstitution, createPortfolio, deleteExperience, deleteInstitution, deletePortfolio, resolveCompanyId, resolveEducationId, updateExperience, updateInstitution, updatePortfolio } from '../../../entities/student/index.js';
import { packExperienceAdditionalInfo } from '../../../shared/lib/experienceWebUrl.js';
import { buildPortfolioPayload } from '../../../shared/lib/portfolio.js';
import { toBusynessApiValue } from '../../../entities/student/index.js';

/**
 * ?????????? ????? ?????? ??????? ????????.
 * ???????? ?? ProfileSectionEditor ??? ????????? ?????????????????? ????????.
 */
export const persistProfileSection = async ({
    section,
    student,
    avatarFile,
    firstName,
    lastName,
    middleName,
    specialityId,
    bio,
    city,
    cityOptions,
    birthDate,
    jobSearchStatus,
    desiredBusyness,
    busyness,
    selectedSkillIds,
    portfolios,
    portfolioDrafts,
    experiences,
    experienceDrafts,
    educations,
    educationDrafts,
}) => {
    const studentId = student.id;
    if (section === 'avatar') {
        if (!avatarFile) throw new Error('Выберите файл');
        await uploadStudentPhoto(studentId, avatarFile);
    }

    if (section === 'name') {
        await patchStudentMe({
            firstName: firstName.trim() || null,
            lastName: lastName.trim() || null,
            middleName: middleName.trim() || null,
        });
    }

    if (section === 'specialty') {
        if (!specialityId) throw new Error('Выберите специальность');
        await patchStudentMe({ specialityId: Number(specialityId) });
    }

    if (section === 'bio') {
        await patchStudentMe({ bio: bio.trim() });
    }

    if (section === 'info') {
        const nextCity = city.trim();
        const known = new Set(cityOptions.map((name) => String(name).trim()));
        const savedCity = String(student.city || '').trim();
        if (savedCity) known.add(savedCity);
        if (nextCity && !known.has(nextCity)) {
            throw new Error('Выберите город из списка');
        }
        await patchStudentMe({
            city: nextCity || null,
            birthDate: birthDate || null,
        });
    }

    if (section === 'status') {
        await patchStudentMe({
            jobSearchStatus: jobSearchStatus || null,
            desiredBusyness: toBusynessApiValue(desiredBusyness),
            busyness: toBusynessApiValue(busyness),
        });
    }

    if (section === 'skills') {
        const ids = selectedSkillIds
            .map((id) => Number(id))
            .filter((id) => Number.isFinite(id) && id > 0);
        await patchStudentMe({
            skillsIds: ids,
            skillIds: ids,
        });
    }

    if (section === 'portfolio') {
        const existingIds = new Set(
            (Array.isArray(portfolios) ? portfolios : [])
                .map((item) => item?.id)
                .filter((id) => id != null)
                .map(String),
        );
        const keptIds = new Set();

        for (const draft of portfolioDrafts) {
            const built = buildPortfolioPayload({ ...draft, studentId });
            if (built.empty) continue;
            if (built.error) throw new Error(built.error);
            if (draft.id != null) {
                await updatePortfolio(draft.id, built.body);
                keptIds.add(String(draft.id));
            } else {
                await createPortfolio(built.body);
            }
        }

        for (const id of existingIds) {
            if (!keptIds.has(id)) await deletePortfolio(id);
        }
    }

    if (section === 'experience') {
        const existingIds = new Set(
            (Array.isArray(experiences) ? experiences : [])
                .map((item) => item?.id)
                .filter((id) => id != null)
                .map(String),
        );
        const keptIds = new Set();

        for (const draft of experienceDrafts) {
            const companyName = draft.companyName?.trim() || '';
            const position = draft.position?.trim() || '';
            if (!companyName || !position || !draft.startDate) {
                throw new Error('Заполните название, роль и дату начала у каждой записи');
            }
            const companyId = await resolveCompanyId(companyName, draft.companyId);
            const body = {
                studentId,
                companyId,
                position,
                startDate: draft.startDate,
                experienceType: draft.experienceType === 'PROJECT' ? 'PROJECT' : 'WORK',
                additionalInfo: packExperienceAdditionalInfo(
                    draft.additionalInfo || '',
                    draft.companyUrl || '',
                ),
            };
            if (draft.endDate) body.endDate = draft.endDate;

            if (draft.id != null) {
                await updateExperience(draft.id, body);
                keptIds.add(String(draft.id));
            } else {
                await createExperience(body);
            }
        }

        for (const id of existingIds) {
            if (!keptIds.has(id)) await deleteExperience(id);
        }
    }

    if (section === 'education') {
        const existingIds = new Set(
            (Array.isArray(educations) ? educations : [])
                .map((item) => item?.id)
                .filter((id) => id != null)
                .map(String),
        );
        const keptIds = new Set();

        for (const draft of educationDrafts) {
            const institutionName = draft.institutionName?.trim() || '';
            if (!institutionName || !draft.startYear || !draft.endYear) {
                throw new Error('Заполните учебное заведение и годы');
            }
            const educationId = await resolveEducationId(
                institutionName,
                draft.educationId,
                [],
                {
                    webUrl: draft.webUrl,
                    additionalInfo: draft.educationLevel || draft.direction || institutionName,
                },
            );
            const body = {
                studentId,
                educationId,
                startYear: Number(draft.startYear),
                endYear: Number(draft.endYear),
                educationType: draft.educationType === 'COURSE' ? 'COURSE' : 'STATE',
                direction: (draft.direction || '').trim() || undefined,
                educationLevel: (draft.educationLevel || '').trim() || undefined,
            };

            if (draft.id != null && Number(draft.id) > 0) {
                await updateInstitution(draft.id, body);
                keptIds.add(String(draft.id));
            } else {
                await createInstitution(body);
            }
        }

        for (const id of existingIds) {
            if (!keptIds.has(id)) await deleteInstitution(id);
        }
    }
};
