import { memo } from 'react';
import { useSelector } from 'react-redux';

const Preview = ({ selectedSubject="", selectedDay="", chosenSeat, isPaid=false }) => {

  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers,
  );

  const schedule = currentTeacher?.schedule;

  const subjectRatesMap = new Map();
  schedule?.rates?.forEach((r) => {
    subjectRatesMap.set(r.subjectName, r.calculatedRate);
  });

  const currentCalculatedRate =
    subjectRatesMap.get(selectedSubject) ||
    schedule?.rates?.[0]?.calculatedRate ||
    1500;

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

  const getPackageDaysPreview = () => {
    if (!chosenSeat || !schedule?.selectedDays?.length) return "";
    const seatStr = `from ${formatTime12h(chosenSeat.startTime)} to ${formatTime12h(chosenSeat.endTime)}`;
    const daysStr = schedule.selectedDays
      .map((d) => `${d.slice(0, 3)}`)
      .join(", ");
    const totalClasses = (schedule.daysPerWeek || 3) * 4;
    
    return `Your Monthly Package: ${currentCalculatedRate} PKR per Month ${seatStr} on ${daysStr} (${schedule.daysPerWeek || 3} days/wk, ${totalClasses} classes/mo) `;
  };
  
  return (
  <>
    {chosenSeat && (
      <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-1 text-xs">
        <span className="font-semibold text-emerald-900 block">
          Package Preview:
          </span>
          {isPaid ?
            <p className="text-blue-800 font-medium">
              {getPackageDaysPreview()}
            </p>
            :
            <p className="text-emerald-800 font-medium">
              Your Trial: {selectedDay},{" "}
              {formatSeatTime(
                chosenSeat.startTime,
                chosenSeat.endTime,
              )}{" "}
              ({schedule?.duration || 30} min) - Free
            </p>
          }
      </div>
    )}
  </>
  )
}

export default memo(Preview)