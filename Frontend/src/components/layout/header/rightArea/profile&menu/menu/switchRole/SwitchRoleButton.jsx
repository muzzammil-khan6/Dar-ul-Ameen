import { memo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux';
import { changeActiveRole } from '../../../../../../../store/slices/authSlice';
import { useNavigate } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import ConfirmModal from '../../../../../../common/ConfirmModal';

const SwitchRoleButton = ({ setProfileOpen }) => {

  const [showConfirm, setShowConfirm] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { t } = useTranslation();
 
  const { user, activeRole } = useSelector((state) => state.auth || {});
  const currentRole =
    activeRole || (Array.isArray(user?.role) ? user.role[0] : user?.role);

  const anotherRole = currentRole === "student" ? "teacher" : "student";  
  const hasMultipleRoles = Array.isArray(user?.roles) && user.roles.length > 1;

  const handleSwitchRole = async (targetRole) => {
    if (isSwitching) return;
    setIsSwitching(true);
    try {
      const res = await dispatch(changeActiveRole(targetRole));
      setShowConfirm(false);
      setProfileOpen(false);
      if (res.meta.requestStatus === "fulfilled") {
        if (targetRole === "student") {
          navigate("/student/dashboard", { replace: true });
        } else {
          navigate("/teacher/dashboard", { replace: true });
        }
      }
    } finally {
      setIsSwitching(false);
    }
  };   
  

  return (
      <div className="py-1 border-b border-border">
        <span className="px-3 py-1 text-[10px] text-muted font-bold uppercase block">
          Switch Portal
        </span>
          <button
            type="button"
            onClick={() => setShowConfirm(true)}
            className="w-full flex items-center gap-2 px-4 py-2 text-xs text-primarhover:bg-sagetransition-colors   cursor-pointer text-left"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>
              {hasMultipleRoles
                ? (<>
                  {t("nav.changeRole")}{" "}
                  {anotherRole === "teacher"
                    ? t("nav.teacher")
                    : t("nav.student")}
                  </>)
                : (<>
                  {t("Become a ")}
                  {anotherRole === "teacher"
                    ? t("nav.teacher")
                    : t("nav.student")}
                </>)}
            </span>
      </button>
      {showConfirm && (
        <ConfirmModal
          message={ hasMultipleRoles ? "Do you like switching your role?" : "Would you like to add a new character?" }
          onYes={() => handleSwitchRole(anotherRole)}
          onNo={() => setShowConfirm(false)}
        />
      )}
    </div>
  )
}

export default memo(SwitchRoleButton)