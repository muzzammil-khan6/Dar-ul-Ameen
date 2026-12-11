import { useTranslation } from "react-i18next"
import { useDispatch, useSelector } from "react-redux";
import { setFilter } from "../../../../store/slices/publicTeachersSlice";


const CityFilter = () => {

  const { t } = useTranslation();
  const dispatch = useDispatch();

  const { filters } = useSelector(
    (state) => state.publicTeachers,
  );

  const cityOptions = [
    "All",
    "Karachi",
    "Lahore",
    "Islamabad",
    "Rawalpindi",
    "Faisalabad",
    "Peshawar",
    "Multan",
    "Quetta",
  ];
  
  const handleFilterChange = (key, value) => {
    dispatch(setFilter({ [key]: value }));
  };
  return (
    <div>
        <label className="block text-xs font-semibold text-charcoal uppercase tracking-wider mb-1.5">
          {t("common.city")}
        </label>
        <select
          value={filters.city}
          onChange={(e) => handleFilterChange("city", e.target.value)}
          className="w-full px-3 py-2 text-xs bg-white border border-border rounded-lg text-charcoal focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
        >
          {cityOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
  )
}

export default CityFilter