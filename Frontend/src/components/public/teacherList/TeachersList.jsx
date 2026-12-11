import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import Card from "../../common/Card";
import {
  fetchPublicTeachers,
} from "../../../store/slices/publicTeachersSlice";
import { fetchSubjects } from "../../../store/slices/adminSlice";
import {
  fetchStudentBookings,
  fetchStudentTrials,
} from "../../../store/slices/studentSlice";
import Header from "./header/Header";
import SearchByName from "./filterSection/SearchByName";
import SubjectFilter from "./filterSection/SubjectFilter";
import GradeFilter from "./filterSection/GradeFilter";
import CityFilter from "./filterSection/CityFilter";
import DaysNumFilter from "./filterSection/DaysNumFilter";
import DaysStrFilter from "./filterSection/DaysStrFilter";
import DurationFilter from "./filterSection/DurationFilter";
import GenderFilter from "./filterSection/GenderFilter";
import RatingFilter from "./filterSection/RatingFilter";
import Heading from "./filterSection/Heading";
import RenderTeachersList from "./RenderTeachersList";

export default function TeachersList() {
  const dispatch = useDispatch();

  const { user, activeRole } = useSelector((state) => state.auth);
  const { filters } = useSelector(
    (state) => state.publicTeachers,
  );


  const isStudent =
    Boolean(user) &&
    (activeRole === "student" ||
      (!activeRole &&
        (user.role === "student" ||
          (Array.isArray(user.role) && user.role.includes("student")))));

  // Load subjects for dropdown and initial teachers
  useEffect(() => {
    dispatch(fetchSubjects());
  }, [dispatch]);

  // If student is logged in, fetch their bookings and trials to detect existing applications
  useEffect(() => {
    if (isStudent) {
      dispatch(fetchStudentBookings());
      dispatch(fetchStudentTrials());
    }
  }, [isStudent, dispatch]);

  // Fetch teachers whenever filters change (debounced 300ms to avoid API spam on keystrokes)
  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch(fetchPublicTeachers(filters));
    }, 300);
    return () => clearTimeout(timer);
  }, [dispatch, filters]);


  return (
    <div className="bg-ivory text-charcoal min-h-screen my-12 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <Header/>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Left Sidebar: Filters */}
          <aside className="lg:col-span-1">
            <Card className="p-5 flex flex-col top-24 space-y-5 bg-white border border-border rounded-xl">
              
              <Heading />
              {/* Search by Name */}
              <SearchByName/>
              {/* Subject */}
              <SubjectFilter/>
              {/* Grade */}
              <GradeFilter/>
              {/* City */}
              <CityFilter/>
              {/* Days Per Week (1 to 7) */}
              <DaysNumFilter/>
              {/* Available Teaching Day (Monday, Tuesday, etc.) */}
              <DaysStrFilter/>
              {/* Duration (20, 30, 40, 50, 60 min) */}
              <DurationFilter/>
              {/* Gender */}
              <GenderFilter/>
              {/* Rating */}
              <RatingFilter/>
            
            </Card>
          </aside>

          {/* Right Main Area: Teachers List */}
          <main className="lg:col-span-3">
            <RenderTeachersList />
          </main>
        </div>
      </div>
    </div>
  );
}
