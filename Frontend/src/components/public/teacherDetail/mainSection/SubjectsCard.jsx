import { BookOpen } from 'lucide-react';
import { memo } from 'react'
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import Card from '../../../common/Card';

const SubjectsCard = ({ selectedSubject, setSelectedSubject, setSelectedGrade }) => {

  const { t } = useTranslation();

  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers,
  );

  const schedule = currentTeacher?.schedule;  

  const subjectRatesMap = new Map();
  schedule?.rates?.forEach((r) => {
    subjectRatesMap.set(r.subjectName, r.calculatedRate);
  });  

  return (
    <Card className="p-6 bg-white border border-border rounded-xl">
      <h3 className="text-sm font-bold text-charcoal mb-4 flex items-center gap-2">
        <BookOpen className="w-4 h-4 text-primary" />
        {t("teacherProfile.subjectsTaught")}
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {schedule?.subjects?.map((sub, i) => {
          const isSelected = sub.name === selectedSubject;
          return (
            <div
              key={i}
              onClick={() => {
                setSelectedSubject(sub.name);
                if (sub.grades?.length > 0) setSelectedGrade(sub.grades[0]);
              }}
              className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                isSelected
                  ? "border-primary bg-sage/60 ring-1 ring-primary shadow-xs"
                  : "border-border bg-sage/20 hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-charcoal">
                    {sub.name}
                  </span>
                  {isSelected && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-primary text-white">
                      Selected
                    </span>
                  )}
                </div>
                <span className="text-xs font-semibold text-primary">
                  {subjectRatesMap.get(sub.name) || 1500} PKR / month
                </span>
              </div>

              <div className="flex flex-wrap gap-1">
                {sub.grades?.map((g, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded text-[11px] bg-white border border-border text-muted"
                  >
                    {g}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  )
}

export default memo(SubjectsCard)