import { memo } from 'react'
import { useDispatch } from 'react-redux';
import { changeActiveRole } from '../../../../../../../store/slices/authSlice';
import { useNavigate } from 'react-router-dom';

const SwitchRoleButton = ({ setProfileOpen }) => {
  
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const { user, activeRole } = useSelector((state) => state.auth || {});
  const currentRole =
    activeRole || (Array.isArray(user?.role) ? user.role[0] : user?.role);

  const handleSwitchRole = async (targetRole) => {
    setProfileOpen(false);
    const res = await dispatch(changeActiveRole(targetRole));
    if (res.meta.requestStatus === "fulfilled") {
      if (targetRole === "teacher") {
        navigate("/teacher/dashboard");
      } else {
        navigate("/student/dashboard");
      }
    }
  };   
  
  return (
    <div className="py-1 border-b border-border">
      <span className="px-3 py-1 text-[10px] text-muted font-bold uppercase block">
        Switch Portal
      </span>
      {user.role.map((r) => (
        <button
          key={r}
          type="button"
          onClick={() => handleSwitchRole(r)}
          className="w-full flex items-center gap-2 px-4 py-2 text-xs text-primarhover:bg-sagetransition-colors cursor-pointer text-left"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>
            {t("nav.changeRole")}{" "}
            {currentRole === "student"
              ? t("nav.teacher")
              : t("nav.student")}
          </span>
        </button>
      ))}
    </div>
  )
}

export default memo(SwitchRoleButton)