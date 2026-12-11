import { Calendar } from 'lucide-react';
import React from 'react'
import { useTranslation } from 'react-i18next'
import { useSelector } from 'react-redux';
import Card from '../../../common/Card';

const Schedule = () => {

  const { t } = useTranslation();

  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers,
  );
  const schedule = currentTeacher?.schedule; 
  const availablePaidSeats = currentTeacher?.availablePaidSeats || [];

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
    <Card className="p-6 bg-white border border-border rounded-xl">
      <h3 className="text-sm font-bold text-charcoal mb-4 flex items-center gap-2">
        <Calendar className="w-4 h-4 text-primary" />
        {t("teacherProfile.schedulePreview")}
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <div className="p-3 rounded-lg bg-sage/60 border border-border text-center">
          <span className="text-[11px] text-muted block uppercase">
            Days per week
          </span>
          <span className="text-base font-bold text-primary">
            {schedule?.daysPerWeek || 3} Days
          </span>
        </div>

        <div className="p-3 rounded-lg bg-sage/60 border border-border text-center">
          <span className="text-[11px] text-muted block uppercase">
            Class Duration
          </span>
          <span className="text-base font-bold text-primary">
            {schedule?.duration || 30} Minutes
          </span>
        </div>

        <div className="p-3 rounded-lg bg-sage/60 border border-border text-center">
          <span className="text-[11px] text-muted block uppercase">
            Package Length
          </span>
          <span className="text-base font-bold text-primary">
            1 Month (4 Wks)
          </span>
        </div>
      </div>

      {/* Teaching Days & Available Time Slots */}
      <div className="space-y-4">
        <div>
          <span className="text-xs font-semibold text-charcoal block mb-2">
            {t("teacherProfile.teachingDays")}:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {schedule?.selectedDays?.map((day) => (
              <span
                key={day}
                className="px-2.5 py-1 rounded-md text-xs font-semibold bg-sage text-primary border border-border"
              >
                {t(`common.days.${day}`, day)}
              </span>
            ))}
          </div>
        </div>

        <div>
          <span className="text-xs font-semibold text-slate-700 block mb-2">
            {t("teacherProfile.availableTimeSlots")}:
          </span>
          <div className="flex flex-wrap gap-2">
            {availablePaidSeats.length > 0 ? (
              availablePaidSeats.map((seat, sIdx) => (
                <span
                  key={sIdx}
                  className="px-3 py-1.5 rounded-lg text-xs font-mono font-bold bg-slate-50 border border-slate-200 text-slate-800 shadow-xs"
                >
                  {formatSeatTime(seat.startTime, seat.endTime)}
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-400 italic">
                No available seats currently
              </span>
            )}
          </div>
        </div>
      </div>
    </Card>
  )
}

export default Schedule