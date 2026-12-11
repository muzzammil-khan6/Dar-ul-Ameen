import React from 'react'
import { useTranslation } from 'react-i18next'
import { useDispatch, useSelector } from 'react-redux';
import { setFilter } from '../../../../store/slices/publicTeachersSlice';

const GradeFilter = () => {

  const { t } = useTranslation();
  const dispatch = useDispatch();

  const { filters } = useSelector(
    (state) => state.publicTeachers,
  );

  const gradeOptions = [
    "All",
    "Class 1-5",
    "Class 6-8",
    "Class 9",
    "Class 10",
    "Class 11",
    "Class 12",
    "O Level",
    "A Level",
  ];

  const handleFilterChange = (key, value) => {
    dispatch(setFilter({ [key]: value }));
  };
  
  return (
    <div>
      <label className="block text-xs font-semibold text-charcoal uppercase tracking-wider mb-1.5">
        {t("common.grade")}
      </label>
      <select
        value={filters.grade}
        onChange={(e) => handleFilterChange("grade", e.target.value)}
        className="w-full px-3 py-2 text-xs bg-white border border-border rounded-lg text-charcoal focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
      >
        {gradeOptions.map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
      </select>
    </div>
  )
}

export default GradeFilter