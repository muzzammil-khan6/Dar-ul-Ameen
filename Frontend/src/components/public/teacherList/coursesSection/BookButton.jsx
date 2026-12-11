import { memo } from 'react'
import { Link } from 'react-router-dom';
import Button from '../../../common/Button';
import { useSelector } from 'react-redux';
import { Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const BookButton = ({ teacher, subject }) => {

  const { t } = useTranslation();
  const { user } = useSelector((state) => state.auth); 
  const { bookings: studentBookings, trials: studentTrials } = useSelector(
    (state) => state.student,
  );  

  const bookNowUrl = `/teachers/${teacher._id}?subject=${encodeURIComponent(subject.name)}${subject.grades?.[0] ? `&grade=${encodeURIComponent(subject.grades[0])}` : ""}`; 
  
  const activeTrial =
    studentTrials?.find(
      (t) =>
        (t.teacher?._id === teacher._id || t.teacher === teacher._id) &&
        t.subject?.toLowerCase() === subject.name?.toLowerCase() &&
        ["pending", "accepted"].includes(t.status),
    ) ||
    teacher.activeBookings?.find(
      (b) =>
        b.isTrial &&
        b.subject?.toLowerCase() === subject.name?.toLowerCase() &&
        ["pending", "accepted"].includes(b.status),
  );

  const activeBooking =
    studentBookings?.find(
              (b) =>
                (b.teacher?._id === teacher._id || b.teacher === teacher._id) &&
                b.subject?.toLowerCase() === subject.name?.toLowerCase() &&
                [
                  "pending",
                  "accepted_by_teacher",
                  "payment_done, waiting_for_admin",
                  "active",
                  "confirmed",
                ].includes(b.status),
    ) ||
    teacher.activeBookings?.find(
      (b) =>
        !b.isTrial &&
        b.subject?.toLowerCase() === subject.name?.toLowerCase() &&
        [
          "pending",
          "accepted_by_teacher",
          "payment_done, waiting_for_admin",
          "active",
          "confirmed",
        ].includes(b.status),
    );
  
  const isPending = activeBooking?.status === "pending";


  return (
    <>
    {!user ? (
      // Public Portal 
      <Link to="/login" state={{ from: bookNowUrl }}>
        <Button variant="primary" size="sm">
          {t("teachers.loginToBook")}
        </Button>
      </Link>
      ) : (
       // Student Portal   
      <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2">
        {activeBooking ? (
          <Link to="/student/bookings">
            <span className="inline-flex items-center text-[11px] font-medium text-amber-800 bg-amber/15 border border-amber/30 px-2.5 py-1 rounded-md hover:bg-amber/25 transition-colors">
              <Clock className="w-3.5 h-3.5 mr-1 text-amber" />
              {isPending
                ? t("teachers.applicationSent")
                : t("teachers.alreadyBooked")}
            </span>
          </Link>
        ) : activeTrial ? (
          <Link
            to="/student/bookings"
            state={{ activeTab: "trials" }}
          >
            <span className="inline-flex items-center text-[11px] font-medium text-primary bg-sage border border-border px-2.5 py-1 rounded-md hover:bg-sage/80 transition-colors">
              <Clock className="w-3.5 h-3.5 mr-1 text-primary" />
              Trial ({activeTrial.status})
            </span>
          </Link>
        ) : null}
        <Link to={bookNowUrl}>
          <Button variant="primary" size="sm">
            {t("teachers.bookNow")}
          </Button>
        </Link>
      </div>
    )}
    </>
  )
}

export default memo(BookButton)