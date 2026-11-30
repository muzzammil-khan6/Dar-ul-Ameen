import { memo } from 'react'
import { useSelector } from 'react-redux';

const ProfileName = () => {

  const { user, activeRole } = useSelector((state) => state.auth || {});
  const currentRole =
    activeRole || (Array.isArray(user?.role) ? user.role[0] : user?.role);
  
  return (
    <div className="hidden md:flex flex-col text-left">
        <span className="text-xs font-semibold text-charcoal leading-tight max-w-[120px] truncate">
          {user.fullName}
        </span>
        <span className="text-[10px] text-primary font-medium capitalize">
          {currentRole}
        </span>
      </div>
  )
}

export default memo(ProfileName)