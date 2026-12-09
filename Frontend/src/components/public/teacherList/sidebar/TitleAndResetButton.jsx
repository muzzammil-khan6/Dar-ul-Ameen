import { Filter, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';
import { resetFilters } from '../../../../store/slices/publicTeachersSlice';

const TitleAndResetButton = () => {

  const { t } = useTranslation();
  const dispatch = useDispatch();

  const handleClearFilters = () => {
    dispatch(resetFilters());
  };  

  return (
    <div className="flex items-center justify-between pb-3 border-b border-border">
        <div className="flex items-center gap-2 font-bold text-sm text-charcoal">
          <Filter className="w-4 h-4 text-primary" />
          <span>{t("teachers.filters")}</span>
        </div>
        <button
          type="button"
          onClick={handleClearFilters}
          className="text-xs text-primary hover:text-primaryDark flex items-center gap-1 font-medium cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{t("common.clearFilters")}</span>
        </button>
      </div>
  )
}

export default TitleAndResetButton