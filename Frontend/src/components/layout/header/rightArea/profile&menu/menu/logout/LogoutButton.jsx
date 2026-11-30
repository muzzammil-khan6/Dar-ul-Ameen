import { LogOut } from 'lucide-react';
import { memo } from 'react'
import { useDispatch } from 'react-redux';
import { logoutUser } from '../../../../../../../store/slices/authSlice';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const LogoutButton = ({ setProfileOpen }) => {

  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { t } = useTranslation();

  const handleLogout = async () => {
    await dispatch(logoutUser());
    setProfileOpen(false);
    navigate("/login");
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="w-full flex items-center gap-2 px-4 py-2 text-xs text-charcoahover:bg-sagetransition-colorscursor-pointer text-left"
    >
      <LogOut className="w-3.5 h-3.5 text-muted" />
      <span>{t("nav.logout")}</span>
    </button>
  )
}

export default memo(LogoutButton)