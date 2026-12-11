import React from 'react'
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { setFilter } from '../../../../store/slices/publicTeachersSlice';

const GenderFilter = () => {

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
        {t("common.gender")}
      </label>
      <div className="grid grid-cols-3 gap-1">
        {["All", "Male", "Female"].map((g) => {
          const selected = filters.gender === g;
          return (
            <button
              key={g}
              type="button"
              onClick={() => handleFilterChange("gender", g)}
              className={`py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                selected
                  ? "bg-primary text-white border-primary font-semibold"
                  : "bg-white text-charcoal border-border hover:bg-sage/40"
              }`}
            >
              {g}
            </button>
          );
        })}
      </div>
    </div>
  )
}

export default GenderFilter