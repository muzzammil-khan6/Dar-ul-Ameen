import { memo, useEffect, useMemo, useState } from 'react'
import Modal from '../../../common/Modal';
import Button from '../../../common/Button';
import SubjectFilter from './components/SubjectFilter';
import GradeFilter from './components/GradeFilter';
import DayFilter from './components/DayFilter';
import SeatFilter from './components/SeatFilter';
import Preview from './components/Preview';
import BookButton from './components/BookButton';
import { useNavigate, useParams } from 'react-router-dom';
import { createTrial } from '../../../../store/slices/studentSlice';
import { useDispatch, useSelector } from 'react-redux';

const TrialModel = ({ selectedSubject, selectedGrade, setSelectedGrade, trialModalOpen, setTrialModalOpen, trialError, setTrialError }) => {
  const { id } = useParams();

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [selectedTrialSeatIndex, setSelectedTrialSeatIndex] = useState(0); 
  const [selectedTrialDay, setSelectedTrialDay] = useState("");
  const [isTrialSubmitting, setIsTrialSubmitting] = useState(false); 

  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers
  );
  const schedule = currentTeacher?.schedule;
  const availableSeatsByDay = currentTeacher?.availableSeatsByDay || {};

  useEffect(() => {
    if (schedule?.selectedDays?.length > 0 && !selectedTrialDay) {
      setSelectedTrialDay(schedule.selectedDays[0]);
    }
  }, [schedule, selectedTrialDay]);  

  const currentDaySeats = useMemo(() => {
    return availableSeatsByDay[selectedTrialDay] || [];
  }, [availableSeatsByDay, selectedTrialDay]);

  const chosenTrialSeat =
    currentDaySeats[selectedTrialSeatIndex] || currentDaySeats[0];  
  
  const handleConfirmTrial = async (e) => {
    e.preventDefault();
    setTrialError("");
    if (
      !selectedSubject ||
      !selectedGrade ||
      !selectedTrialDay ||
      !chosenTrialSeat
    ) {
      setTrialError(
        "Please select subject, grade, day, and an available seat.",
      );
      return;
    }

    setIsTrialSubmitting(true);
    const result = await dispatch(
      createTrial({
        teacherId: id,
        subject: selectedSubject,
        grade: selectedGrade,
        day: selectedTrialDay,
        seat: {
          startTime: chosenTrialSeat.startTime,
          endTime: chosenTrialSeat.endTime,
        },
        startTime: chosenTrialSeat.startTime,
        endTime: chosenTrialSeat.endTime,
      }),
    );
    setIsTrialSubmitting(false);

    if (result.meta.requestStatus === "fulfilled") {
      dispatch(fetchTeacherDetail(id));
      dispatch(fetchStudentTrials());
      setTrialModalOpen(false);
      navigate("/student/bookings", { state: { activeTab: "trials" } });
    } else {
      const errMsg = result.payload || "Failed to book trial";
      setTrialError(errMsg);
    }
  };
  
  return (
    <Modal
      isOpen={trialModalOpen}
      onClose={() => setTrialModalOpen(false)}
      title="Book Free Trial Class"
      maxWidth="max-w-md"
    >
      {trialError && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 space-y-2">
          <p className="font-semibold">{trialError}</p>
          {trialError.toLowerCase().includes("already took a trial") && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setTrialModalOpen(false);
                setBookingModalOpen(true);
              }}
              className="w-full mt-2"
            >
              Book Paid Package
            </Button>
          )}
        </div>
      )}

      <form onSubmit={handleConfirmTrial} className="space-y-4">

        <SubjectFilter selectedSubject={selectedSubject}/>
        <GradeFilter selectedSubject={selectedSubject} selectedGrade={ selectedGrade } setSelectedGrade={ setSelectedGrade }/>
        <DayFilter selectedTrialDay={selectedTrialDay} setSelectedTrialDay={setSelectedTrialDay} setSelectedTrialSeatIndex={setSelectedTrialSeatIndex}/>
        <SeatFilter availableDaySeats={currentDaySeats} selectedSeatIndex={selectedTrialSeatIndex} setSelectedSeatIndex={setSelectedTrialSeatIndex}/>
        <Preview selectedDay={selectedTrialDay} chosenSeat={chosenTrialSeat}/>
        <BookButton setModalOpen={setTrialModalOpen} isLoading={isTrialSubmitting} chosenSeat={chosenTrialSeat} availableSeats={ currentDaySeats } />

      </form>
    </Modal>
  )
}

export default memo(TrialModel)