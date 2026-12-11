import { memo } from 'react'
import { useSelector } from 'react-redux';

const DayFilter = ({ selectedTrialDay, setSelectedTrialDay, setSelectedTrialSeatIndex }) => {

  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers,
  );

  const schedule = currentTeacher?.schedule;


  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
        Select Day *
      </label>
      <select
        value={selectedTrialDay}
        onChange={(e) => {
          setSelectedTrialDay(e.target.value);
          setSelectedTrialSeatIndex(0);
        }}
        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        {schedule?.selectedDays?.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
    </div>
  )
}

export default memo(DayFilter)