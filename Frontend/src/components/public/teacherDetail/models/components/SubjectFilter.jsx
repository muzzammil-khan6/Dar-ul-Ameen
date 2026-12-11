import { memo } from 'react'
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

const SubjectFilter = ({ selectedSubject }) => {

  const { t } = useTranslation();

  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers,
  );

  const schedule = currentTeacher?.schedule;
  
  const subjectRatesMap = new Map();
  schedule?.rates?.forEach((r) => {
    subjectRatesMap.set(r.subjectName, r.calculatedRate);
  });  
  
  const handleSubjectChange = (e) => {
    const subName = e.target.value;
    setSelectedSubject(subName);
    const sub = schedule.subjects.find((s) => s.name === subName);
    if (sub && sub.grades?.length > 0) {
      setSelectedGrade(sub.grades[0]);
    } else {
      setSelectedGrade("");
    }
  };  

  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
        {t("teacherProfile.selectSubject")} *
      </label>
      <select
        value={selectedSubject}
        onChange={handleSubjectChange}
        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        {schedule?.subjects?.map((sub) => (
          <option key={sub.name} value={sub.name}>
            {sub.name}({subjectRatesMap.get(sub.name) || 1500} PKR / month)
          </option>
        ))}
      </select>
    </div>
  )
}

export default memo(SubjectFilter)