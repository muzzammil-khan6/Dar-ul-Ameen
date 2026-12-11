import React from 'react'
import { useTranslation } from 'react-i18next'
import { useDispatch, useSelector } from 'react-redux';
import { setFilter } from '../../../../store/slices/publicTeachersSlice';

const RatingFilter = () => {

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
        Rating
      </label>
      <select
        value={filters.rating}
        onChange={(e) => handleFilterChange("rating", e.target.value)}
        className="w-full px-3 py-2 text-xs bg-white border border-border rounded-lg text-charcoal focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
      >
        <option value="All">{t("common.all")}</option>
        <option value="4+">★ 4.0 & above</option>
        <option value="3+">★ 3.0 & above</option>
      </select>
    </div>
  )
}

export default RatingFilter