import { useDispatch, useSelector } from 'react-redux';
import LoadingState from '../../common/LoadingState';
import ErrorState from '../../common/ErrorState';
import EmptyState from '../../common/EmptyState';
import { useTranslation } from 'react-i18next';
import { fetchPublicTeachers, resetFilters } from '../../../store/slices/publicTeachersSlice'
import Card from '../../common/Card';
import TeacherPhoto from './coursesSection/TeacherPhoto';
import TeacherInfo from './coursesSection/TeacherInfo';
import SubjectInfo from './coursesSection/SubjectInfo';
import Schedule from './coursesSection/Schedule';
import BookButton from './coursesSection/BookButton';
import Price from './coursesSection/Price';

const RenderTeachersList = () => {

  const { t } = useTranslation();
  const dispatch = useDispatch();

  const handleClearFilters = () => {
    dispatch(resetFilters());
  };

  const handleError = () => {
    dispatch(fetchPublicTeachers(filters))
  }
    
  const { teachers, filters, isLoading, isError, message } = useSelector(
    (state) => state.publicTeachers,
  );
  
    if (isLoading) {
      return <LoadingState />;
    }
    if (isError) {
      return (
        <ErrorState
          message={message}
          onRetry={ handleError }
        />
      );
    }

    // Expand teachers into individual subject cards
    const teacherSubjectCards = [];
    if (teachers && teachers.length > 0) {
      for (const teacher of teachers) {
        const subjects = teacher.schedule?.subjects || [];
        const rates = teacher.schedule?.rates || [];

        if (subjects.length > 0) {
          for (const sub of subjects) {
            // Subject filter check
            if (
              filters.subject &&
              filters.subject !== "All" &&
              sub.name?.toLowerCase() !== filters.subject.toLowerCase()
            ) {
              continue;
            }

            // Grade filter check
            if (
              filters.grade &&
              filters.grade !== "All" &&
              !sub.grades?.some(
                (g) => g.toLowerCase() === filters.grade.toLowerCase()
              )
            ) {
              continue;
            }

            // Search filter check
            if (filters.search && filters.search.trim()) {
              const q = filters.search.trim().toLowerCase();
              const matchName = teacher.fullName?.toLowerCase().includes(q);
              const matchSub = sub.name?.toLowerCase().includes(q);
              const matchCity = teacher.city?.toLowerCase().includes(q);
              if (!matchName && !matchSub && !matchCity) {
                continue;
              }
            }

            // Find specific rate for this subject
            const rateObj = rates.find(
              (r) => r.subjectName?.toLowerCase() === sub.name?.toLowerCase()
            );
            const subjectRate =
              rateObj?.calculatedRate ||
              rates[0]?.calculatedRate ||
              1500;

            // Price filter check
            if (
              filters.minPrice &&
              filters.minPrice !== "All" &&
              subjectRate < Number(filters.minPrice)
            ) {
              continue;
            }
            if (
              filters.maxPrice &&
              filters.maxPrice !== "All" &&
              subjectRate > Number(filters.maxPrice)
            ) {
              continue;
            }

            teacherSubjectCards.push({
              teacher,
              subject: sub,
              rate: subjectRate,
              cardKey: `${teacher._id}_${sub.name}`,
            });
          }
        } else {
          // Fallback if teacher has no explicit subjects
          const fallbackRate = rates[0]?.calculatedRate || 1500;
          teacherSubjectCards.push({
            teacher,
            subject: { name: "General Tutoring", grades: [] },
            rate: fallbackRate,
            cardKey: `${teacher._id}_general`,
          });
        }
      }
    }

    if (teacherSubjectCards.length === 0) {
      return (
        <EmptyState
          title={t("teachers.noTeachersFound")}
          description="Try broadening your filters or clearing search criteria to see available teachers."
          actionText={t("common.clearFilters")}
          onAction={handleClearFilters}
        />
      );
    }

    return (
      <div className="space-y-4">
        <div className="text-xs text-slate-500 mb-2 font-medium">
          Showing {teacherSubjectCards.length} available subject courses
        </div>
        {teacherSubjectCards.map(({ teacher, subject, rate, cardKey }) => {
          return (
            <Card
              key={cardKey}
              hover
              className="p-6 transition-all"
            >
              <div className="flex flex-col sm:flex-row items-start justify-between gap-6">
                {/* Profile Info */}
                <div className="flex items-start gap-4">
                  <TeacherPhoto teacher={teacher} subject={subject} />
                  <div>
                    <TeacherInfo teacher={teacher} subject={subject} />
                    {/* Prominent Subject & Grades Banner */}
                    <SubjectInfo teacher={teacher} subject={subject}/>
                    {/* Selected Teaching Days */}
                    <Schedule teacher={teacher}/>
                  </div>
                </div>

                {/* Price & Book Action */}
                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-36 w-full sm:w-auto shrink-0 pt-4 sm:pt-0 border-t sm:border-t-0 border-border">
                  <Price subject={subject} rate={rate} />
                  <BookButton teacher={teacher} subject={subject}/>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    );
  };

export default RenderTeachersList