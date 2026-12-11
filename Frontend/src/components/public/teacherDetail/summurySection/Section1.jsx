import { memo } from 'react'
import { useSelector } from 'react-redux';

const Section1 = ({ selectedSubject, selectedGrade }) => {

  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers,
  );
  const schedule = currentTeacher?.schedule;
  
  const subjectRatesMap = new Map();
  schedule?.rates?.forEach((r) => {
    subjectRatesMap.set(r.subjectName, r.calculatedRate);
  });

  const currentCalculatedRate =
    subjectRatesMap.get(selectedSubject) ||
    schedule?.rates?.[0]?.calculatedRate ||
    1500;
  
  return (
    <div>
      <span className="text-xs text-muted block">Monthly Package Rate</span>
      <div className="flex items-baseline gap-1 mt-0.5">
        <span className="text-3xl font-extrabold text-primary">
          {currentCalculatedRate} PKR
        </span>
        <span className="text-xs text-muted">/ month</span>
      </div>
      {selectedSubject && (
        <div className="mt-2.5 pt-2 border-t border-border flex items-center justify-between text-xs">
          <span className="font-medium text-muted">Course Subject:</span>
          <span className="font-bold text-primary bg-sage px-2 py-0.5 rounded border border-border">
            {selectedSubject} {selectedGrade ? `(${selectedGrade})` : ""}
          </span>
        </div>
      )}
      <p className="text-[11px] text-muted mt-2">
        Covers {schedule?.daysPerWeek || 3} days/wk ({(schedule?.daysPerWeek || 3) * 4} classes/mo) of {schedule?.duration || 30} mins
      </p>
    </div>
  )
}

export default memo(Section1)