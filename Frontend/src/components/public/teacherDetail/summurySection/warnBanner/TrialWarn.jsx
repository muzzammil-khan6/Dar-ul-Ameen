import { Clock } from 'lucide-react';
import { memo, useMemo } from 'react'
import { useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';

const TrialWarn = ({ selectedSubject }) => {
  
  const { id } = useParams();
  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers,
  );

  const { studentTrials } = useSelector(
    (state) => state.student);  

  const currentSubjectTrial = useMemo(() => {
    if (
      currentTeacher?.studentTrials &&
      Array.isArray(currentTeacher.studentTrials)
    ) {
      const matched = currentTeacher.studentTrials.find(
        (t) => t.subject?.toLowerCase() === selectedSubject?.toLowerCase(),
      );
      if (matched) return matched;
    }
    if (studentTrials && Array.isArray(studentTrials)) {
      const matched = studentTrials.find(
        (t) =>
          (t.teacher?._id === id || t.teacher === id) &&
          t.subject?.toLowerCase() === selectedSubject?.toLowerCase() &&
          ["pending", "accepted", "completed"].includes(t.status),
      );
      if (matched) return matched;
    }
    if (
      currentTeacher?.existingTrial?.subject?.toLowerCase() ===
      selectedSubject?.toLowerCase()
    ) {
      return currentTeacher.existingTrial;
    }
    return null;
}, [currentTeacher, studentTrials, selectedSubject, id]);
  
  
  return (
    <>
    {currentSubjectTrial && currentSubjectTrial.status !== "cancelled" && (
      <div className="pt-2 space-y-2">
        <div className="p-3.5 rounded-xl bg-sage/60 border border-border text-charcoal space-y-1 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-bold text-primary">
              <Clock className="w-4 h-4 shrink-0 text-primary" />
              <span>
                {currentSubjectTrial.status === "completed"
                  ? "Trial Completed"
                  : `Trial Request (${currentSubjectTrial.status})`}
              </span>
            </div>
            <Link
              to="/student/bookings"
              state={{ activeTab: "trials" }}
              className="text-[11px] font-semibold text-primary hover:underline"
            >
              View
            </Link>
          </div>
          <p className="text-[11px] text-muted leading-relaxed">
            {currentSubjectTrial.status === "completed"
              ? `You have completed your trial for ${currentSubjectTrial.subject} (${currentSubjectTrial.grade}). You can book full packages below.`
              : `Trial for ${currentSubjectTrial.subject} on ${currentSubjectTrial.day} (${formatSeatTime(currentSubjectTrial.startTime, currentSubjectTrial.endTime)}).`}
          </p>
        </div>
      </div>
      )}
    </>
  )
}

export default memo(TrialWarn)