import { memo } from 'react'
import { useSelector } from 'react-redux';

const SeatFilter = ({ availableDaySeats, selectedSeatIndex, setSelectedSeatIndex }) => {

  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers,
  );

  const schedule = currentTeacher?.schedule;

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
    <div>
      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
        Select Time Seat *
      </label>
      {availableDaySeats.length > 0 ? (
        <select
          value={selectedSeatIndex}
          onChange={(e) =>
            setSelectedSeatIndex(Number(e.target.value))
          }
          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono font-medium text-slate-800"
        >
          {availableDaySeats.map((seat, sIdx) => (
            <option key={sIdx} value={sIdx}>
              {formatSeatTime(seat.startTime, seat.endTime)}
            </option>
          ))}
        </select>
      ) : (
        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
          No available time seats free across all teacher schedule days. Please choose
          another day.
        </div>
      )}
      <p className="text-[11px] text-slate-500 mt-1">
        - Same time seat applies automatically to all teacher days.
      </p>
      <p className="text-[11px] text-slate-500 mt-1">
        - Trial duration is auto-calculated ({schedule?.duration || 30}{" "}
        minutes).
      </p>
    </div>
  )
}

export default memo(SeatFilter)