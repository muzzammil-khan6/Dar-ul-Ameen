import { useEffect, useState } from "react";
import { useParams, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import Card from "../../common/Card";
import LoadingState from "../../common/LoadingState";
import ErrorState from "../../common/ErrorState";
import { fetchTeacherDetail } from "../../../store/slices/publicTeachersSlice";
import {
  fetchStudentBookings,
  fetchStudentTrials,
} from "../../../store/slices/studentSlice";
import Header from "./header/Header";
import BackButton from "./header/BackButton";
import TeacherCard from "./mainSection/TeacherCard";
import SubjectsCard from "./mainSection/SubjectsCard";
import Reviews from "./mainSection/Reviews";
import Schedule from "./mainSection/Schedule";
import Section1 from "./summurySection/Section1";
import Section2 from "./summurySection/Section2";
import PaidWarn from "./summurySection/warnBanner/PaidWarn";
import TrialWarn from "./summurySection/warnBanner/TrialWarn";
import Buttons from "./summurySection/Buttons";
import PaidModel from "./models/PaidModel";
import TrialModel from "./models/TrialModel";

export default function TeacherDetail() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const location = useLocation();

  const { user } = useSelector((state) => state.auth);
  const { currentTeacher, isLoading, isError, message } = useSelector(
    (state) => state.publicTeachers,
  );

  // Modals state
  const [bookingModalOpen, setBookingModalOpen] = useState(false);

  // Common selection
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedGrade, setSelectedGrade] = useState("");

  // Trial specific selection
  const [trialError, setTrialError] = useState("");
  const [trialModalOpen, setTrialModalOpen] = useState(false);

  useEffect(() => {
    if (id) {
      dispatch(fetchTeacherDetail(id));
    }
  }, [id, dispatch]);

  useEffect(() => {
    if (
      user?.role === "student" ||
      (Array.isArray(user?.role) && user?.role.includes("student"))
    ) {
      dispatch(fetchStudentBookings());
      dispatch(fetchStudentTrials());
    }
  }, [id, user, dispatch]);

  const teacher = currentTeacher?.teacher;
  const schedule = currentTeacher?.schedule;

  // When teacher loaded or query params change, initialize subject and grade without auto-opening modals
  useEffect(() => {
    if (schedule?.subjects?.length > 0) {
      const searchParams = new URLSearchParams(location.search);
      const querySubject = searchParams.get("subject");
      const queryGrade = searchParams.get("grade");

      const matchedSub = querySubject
        ? schedule.subjects.find(
            (s) => s.name?.toLowerCase() === querySubject.toLowerCase(),
          )
        : null;

      const activeSub = matchedSub || schedule.subjects[0];
      setSelectedSubject(activeSub.name);

      if (queryGrade && activeSub.grades?.includes(queryGrade)) {
        setSelectedGrade(queryGrade);
      } else if (activeSub.grades?.length > 0) {
        setSelectedGrade(activeSub.grades[0]);
      }
    }
  }, [schedule, location.search]);

  const subjectRatesMap = new Map();
  schedule?.rates?.forEach((r) => {
    subjectRatesMap.set(r.subjectName, r.calculatedRate);
  });

  if (isLoading || !teacher) {
    return <LoadingState message="Loading teacher profile..." height="h-96" />;
  }

  if (isError) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4">
        <ErrorState message={message} />
      </div>
    );
  }

  return (
    <div className="bg-ivory text-charcoal min-h-screen py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        <Header/>
        <BackButton/>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">

            <TeacherCard teacher={teacher} />
            <SubjectsCard selectedSubject={selectedSubject} setSelectedSubject={setSelectedSubject} setSelectedGrade={selectedGrade} />
            <Schedule/>
            <Reviews />

          </div>
          <div className="lg:col-span-1">
            <Card className="p-6 sticky top-24 space-y-5 bg-white border border-border rounded-xl">

              <Section1 selectedSubject={ selectedSubject } selectedGrade={selectedGrade} />
              <Section2/>
              {/* If student has bookings with this teacher, show an informative banner */}
              <PaidWarn />
              <TrialWarn selectedSubject={selectedSubject} />
              <Buttons selectedSubject={ selectedSubject } setBookingModalOpen={setBookingModalOpen} setTrialError={setTrialError} setTrialModalOpen={setTrialModalOpen} />
              
            </Card>
          </div>
        </div>
      </div>

      {/* Modals */}
      <TrialModel selectedSubject={selectedSubject} selectedGrade={selectedGrade} setSelectedGrade={setSelectedGrade} trialModalOpen={trialModalOpen} setTrialModalOpen={setTrialModalOpen} trialError={trialError} setTrialError={setTrialError}/>
      <PaidModel selectedSubject={selectedSubject} selectedGrade={selectedGrade} bookingModalOpen={bookingModalOpen} setBookingModalOpen={setBookingModalOpen}/>
    </div>
  );
}
