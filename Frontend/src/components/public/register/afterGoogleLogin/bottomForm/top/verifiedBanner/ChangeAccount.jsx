import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next'
import { useDispatch } from 'react-redux';
import { clearTempGoogleAuth } from '../../../../../../../store/slices/authSlice';
import { useNavigate } from 'react-router-dom';

const ChangeAccount = () => {

  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleChangeGoogleAccount = () => {
    dispatch(clearTempGoogleAuth());
    navigate("/register", { replace: true, state: {} });
  }; 
  
  return (
    <button
        type="button"
        onClick={handleChangeGoogleAccount}
        className="text-xs text-muted hover:text-charcoal flex items-center gap-1 shrink-0 px-2 py-1 rounded hover:bg-sage transition-colors cursor-pointer"
        title={t("auth.changeGoogleAccount")}
      >
        <RefreshCw className="w-3 h-3" />
        <span className="hidden sm:inline">
          {t("auth.changeGoogleAccount")}
        </span>
      </button>
  )
}

export default ChangeAccount