import { memo } from 'react'
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

const GradeFilter = ({ selectedSubject, selectedGrade, setSelectedGrade }) => {

  const { t } = useTranslation();

  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers,
  );

  const schedule = currentTeacher?.schedule;

  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
        {t("teacherProfile.selectGrade")} *
      </label>
      <select
        value={selectedGrade}
        onChange={(e) => setSelectedGrade(e.target.value)}
        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        {schedule?.subjects
          ?.find((s) => s.name === selectedSubject)
          ?.grades?.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
      </select>
    </div>
  )
}

export default memo(GradeFilter)