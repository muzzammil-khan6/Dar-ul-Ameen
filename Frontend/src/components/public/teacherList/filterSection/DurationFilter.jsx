import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux"
import { setFilter } from "../../../../store/slices/publicTeachersSlice";


const DurationFilter = () => {

  const { t } = useTranslation();
  const dispatch = useDispatch();

  const { filters } = useSelector(
    (state) => state.publicTeachers,
  );

  const handleFilterChange = (key, value) => {
    dispatch(setFilter({ [key]: value }));
  };

  return (
    <div>
        <label className="block text-xs font-semibold text-charcoal uppercase tracking-wider mb-1.5">
          {t("common.duration")}
        </label>
        <select
          value={filters.duration}
          onChange={(e) => handleFilterChange("duration", e.target.value)}
          className="w-full px-3 py-2 text-xs bg-white border border-border rounded-lg text-charcoal focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
        >
          <option value="All">{t("common.all")}</option>
          {[20, 30, 40, 50, 60].map((dur) => (
            <option key={dur} value={dur}>
              {dur} {t("common.minutes")}
            </option>
          ))}
        </select>
      </div>
  )
}

export default DurationFilter