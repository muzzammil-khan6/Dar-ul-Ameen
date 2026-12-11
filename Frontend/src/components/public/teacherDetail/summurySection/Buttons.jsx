import { memo, useMemo } from 'react'
import Button from '../../../common/Button'
import { useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';

const Buttons = ({ selectedSubject, setBookingModalOpen, setTrialError, setTrialModalOpen }) => {
  
  const { id } = useParams();
  const navigate = useNavigate();

  const { user } = useSelector((state) => state.auth);
  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers,
  );
  const availablePaidSeats = currentTeacher?.availablePaidSeats || [];

  const { trials: studentTrials } = useSelector(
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

  const handleOpenBooking = () => {
    if (!user) {
      navigate("/login", { state: { from: `/teachers/${id}` } });
      return;
    }
    setBookingModalOpen(true);
  };

  const handleOpenTrial = () => {
    if (!user) {
      navigate("/login", { state: { from: `/teachers/${id}` } });
      return;
    }
    setTrialError("");
    setTrialModalOpen(true);
  };  
  
  return (
    <div className="pt-2 space-y-2.5">
      <Button
        variant="primary"
        size="lg"
        onClick={handleOpenBooking}
        className="w-full shadow-xs"
        disabled={availablePaidSeats.length === 0}
      >
        Book Paid Package
      </Button>
  
      {(!currentSubjectTrial || currentSubjectTrial.status === "cancelled") && (
        <Button
          variant="cta"
          size="lg"
          onClick={handleOpenTrial}
          className="w-full shadow-xs"
        >
          Book Free Trial
        </Button>
      )}
    </div>
  )
}

export default memo(Buttons)