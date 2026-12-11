import { useSelector } from 'react-redux';

const Section2 = () => {

  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers,
  );
  const schedule = currentTeacher?.schedule;
  
  return (
    <div className="space-y-3 pt-3 border-t border-border text-xs text-muted">
      <div className="flex items-center justify-between">
        <span>Days per week</span>
        <span className="font-semibold text-charcoal">
          {schedule?.daysPerWeek || 3} days
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span>Class duration</span>
        <span className="font-semibold text-charcoal">
          {schedule?.duration || 30} mins
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span>Platform guarantee</span>
        <span className="font-semibold text-primary">100% Secure</span>
      </div>
    </div>
  )
}

export default Section2