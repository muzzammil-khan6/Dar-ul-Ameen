import { memo, useState } from 'react'
import Modal from '../../../common/Modal'
import ErrorState from '../../../common/ErrorState'
import SubjectFilter from './components/SubjectFilter'
import GradeFilter from './components/GradeFilter'
import SeatFilter from './components/SeatFilter'
import Preview from './components/Preview'
import BookButton from './components/BookButton'
import { useNavigate, useParams } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { createBooking } from '../../../../store/slices/studentSlice'

const PaidModel = ({ selectedSubject, selectedGrade, bookingModalOpen, setBookingModalOpen }) => {
  
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [selectedPaidSeatIndex, setSelectedPaidSeatIndex] = useState(0);  

  const {
    isLoading: isBookingLoading,
    isError: isBookingError,
    message: bookingError,
  } = useSelector((state) => state.student);
  
  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers
  );
  const availablePaidSeats = currentTeacher?.availablePaidSeats || [];

  const chosenPaidSeat =
    availablePaidSeats[selectedPaidSeatIndex] || availablePaidSeats[0];  

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!selectedSubject || !selectedGrade || !chosenPaidSeat) return;

    const payload = {
      teacherId: id,
      subject: selectedSubject,
      grade: selectedGrade,
      timeSlot: {
        startTime: chosenPaidSeat.startTime,
        endTime: chosenPaidSeat.endTime,
      },
    };

    const result = await dispatch(createBooking(payload));
    if (result.meta.requestStatus === "fulfilled") {
      dispatch(fetchTeacherDetail(id));
      dispatch(fetchStudentBookings());
      setBookingModalOpen(false);
      navigate("/student/bookings", { state: { activeTab: "bookings" } });
    }
  };
  
  return (
    <Modal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        title="Book Paid Package"
        maxWidth="max-w-md"
      >
        {isBookingError && (
          <ErrorState message={bookingError} className="mb-4" />
        )}

        <form onSubmit={handleConfirmBooking} className="space-y-4">
          
          <SubjectFilter selectedSubject={selectedSubject}/>
          <GradeFilter selectedSubject={selectedSubject}/>
          <SeatFilter availableDaySeats={availablePaidSeats} selectedSeatIndex={selectedPaidSeatIndex} setSelectedSeatIndex={setSelectedPaidSeatIndex}/>
          <Preview selectedSubject={ selectedSubject }  chosenSeat={chosenPaidSeat} isPaid={ true } />
          <BookButton setModalOpen={setBookingModalOpen} isLoading={isBookingLoading} chosenSeat={chosenPaidSeat} availableSeats={availablePaidSeats} />
          
        </form>
      </Modal>
  )
}

export default memo(PaidModel)