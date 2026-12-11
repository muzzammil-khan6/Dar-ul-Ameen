import { useTranslation } from 'react-i18next'
import { useDispatch, useSelector } from 'react-redux';
import { setFilter } from '../../../../store/slices/publicTeachersSlice';

const DaysStrFilter = () => {

  const { t } = useTranslation();
  const dispatch = useDispatch();

  const { filters } = useSelector(
    (state) => state.publicTeachers,
  );

  const handleFilterChange = (key, value) => {
    dispatch(setFilter({ [key]: value }));
  };

  const dayOptions = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];  

  return (
    <div>
      <label className="block text-xs font-semibold text-charcoal uppercase tracking-wider mb-1.5">
        {t("teachers.dayFilter")}
      </label>
      <select
        value={filters.day || "All"}
        onChange={(e) => handleFilterChange("day", e.target.value)}
        className="w-full px-3 py-2 text-xs bg-white border border-border rounded-lg text-charcoal focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
      >
        <option value="All">{t("teachers.allDays")}</option>
        {dayOptions.map((d) => (
          <option key={d} value={d}>
            {t(`common.days.${d}`, d)}
          </option>
        ))}
      </select>
    </div>
  )
}

export default DaysStrFilter