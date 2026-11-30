import { LogOut } from 'lucide-react';
import { memo } from 'react'
import { logoutAllDevices } from '../../../../../../../store/slices/authSlice';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';

const logoutAllButton = ({ setProfileOpen }) => {

  
  const navigate = useNavigate();
  const dispatch = useDispatch();
    const { t } = useTranslation();

  const handleLogoutAll = async () => {
    await dispatch(logoutAllDevices());
    setProfileOpen(false);
    navigate("/login");
  };

  return (
    <button
        type="button"
        onClick={handleLogoutAll}
        className="w-full flex items-center gap-2 px-4 py-2 text-xs text-rose-60hover:bg-rosetransition-colors cursor-pointer text-left"
      >
        <LogOut className="w-3.5 h-3.5 text-rose-500" />
        <span>{t("nav.logoutAll")}</span>
      </button>
  )
}

export default memo(logoutAllButton)