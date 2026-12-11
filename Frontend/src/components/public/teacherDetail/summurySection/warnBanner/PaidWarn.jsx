import { Clock } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';

const PaidWarn = () => {

  const { id } = useParams();
  const { t } = useTranslation();

  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers,
  );
  const { studentBookings } = useSelector(
    (state) => state.student);

  const activeTeacherBookings = useMemo(() => {
    if (
      currentTeacher?.activeBookings &&
      Array.isArray(currentTeacher.activeBookings) &&
      currentTeacher.activeBookings.length > 0
    ) {
      return currentTeacher.activeBookings;
    }
    if (!studentBookings || !Array.isArray(studentBookings)) return [];
    return studentBookings.filter(
      (b) =>
        (b.teacher?._id === id || b.teacher === id) &&
        [
          "pending",
          "accepted_by_teacher",
          "payment_done, waiting_for_admin",
          "active",
          "confirmed",
        ].includes(b.status),
    );
  }, [currentTeacher, studentBookings, id]);

    const formatTime12h = (time24) => {
    if (!time24) return "";
    const [hStr, mStr] = time24.split(":");
    let h = parseInt(hStr, 10);
    const m = mStr || "00";
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12;
    if (h === 0) h = 12;
    return `${h}:${m} ${ampm}`;
  };

  const formatSeatTime = (startTime, endTime) => {
    return `${formatTime12h(startTime)} - ${formatTime12h(endTime)}`;
  };
  
  return (
  <>
    {activeTeacherBookings && activeTeacherBookings.length > 0 && (
      <div className="pt-2 space-y-2">
        <div className="p-3.5 rounded-xl bg-amber/15 border border-amber/30 text-charcoal space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-bold text-charcoal">
              <Clock className="w-4 h-4 shrink-0 text-amber" />
              <span>{t("teacherProfile.applicationAlreadySent", "Active Bookings")} ({activeTeacherBookings.length})</span>
            </div>
            <Link
              to="/student/bookings"
              className="text-[11px] font-semibold text-primary hover:underline"
            >
              {t("teacherProfile.viewExistingBooking", "View Bookings")}
            </Link>
          </div>
          <p className="text-[11px] text-muted leading-relaxed">
            You have active booking(s) with this teacher. You can also request a different subject or another available time slot below.
          </p>
          <div className="space-y-1.5 max-h-32 overflow-y-auto">
            {activeTeacherBookings.map((b, idx) => (
              <div
                key={b._id || idx}
                className="flex items-center justify-between text-[11px] bg-white p-2 rounded-lg border border-border"
              >
                <div>
                  <span className="font-semibold text-charcoal block">
                    {b.subject} {b.grade ? `(${b.grade})` : ""}
                  </span>
                  {b.timeSlot && (
                    <span className="text-[10px] text-muted font-mono">
                      {formatSeatTime(b.timeSlot.startTime, b.timeSlot.endTime)}
                    </span>
                  )}
                </div>
                <span className="uppercase px-1.5 py-0.5 rounded bg-sage text-primary font-bold text-[10px] border border-border">
                  {b.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    )}
  </>  
  )
}

export default PaidWarn