import { useTranslation } from 'react-i18next'
import { useDispatch, useSelector } from 'react-redux';

const SubjectFilter = () => {

  const { t } = useTranslation();
  const dispatch = useDispatch();



  const { subjects } = useSelector((state) => state.admin);
  const { filters } = useSelector(
    (state) => state.publicTeachers,
  );  

  const handleFilterChange = (key, value) => {
    dispatch(setFilter({ [key]: value }));
  };
  
  return (
    <div>
      <label className="block text-xs font-semibold text-charcoal uppercase tracking-wider mb-1.5">
        {t("common.subject")}
      </label>
      <select
        value={filters.subject}
        onChange={(e) => handleFilterChange("subject", e.target.value)}
        className="w-full px-3 py-2 text-xs bg-white border border-border rounded-lg text-charcoal focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
      >
        <option value="All">{t("common.all")} Subjects</option>
        {subjects?.map((sub) => (
          <option key={sub._id} value={sub.name}>
            {sub.name}
          </option>
        ))}
      </select>
    </div>
  )
}

export default SubjectFilter