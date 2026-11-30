import { memo } from 'react'
import SwitchRoleButton from './switchRole/SwitchRoleButton';
import LogoutButton from './logout/LogoutButton';
import LogoutAllButton from './logoutAll/logoutAllButton';
import { useSelector } from 'react-redux';

const menu = ({ setProfileOpen }) => {

  const { user, activeRole } = useSelector((state) => state.auth || {});
  const currentRole =
    activeRole || (Array.isArray(user?.role) ? user.role[0] : user?.role);

  return (
    <div className="absolute top-full right-0 mt-2 w-48 bg-white border border-border roundedshadow-xl z-[100] py-2 text-xs">
      {/* Switch Role option if user has multiple roles (Admin cannot change role per spec) */}
      {currentRole !== "admin" && (
      <>
        {Array.isArray(user?.role) && user.role.length > 1 && (
          <SwitchRoleButton setProfileOpen={setProfileOpen}/>
        )}      
        {/* <AddRole/> */}
      </>
      )}
          
      <div className="border-t border-border/50 my-1" />
      {/* Logout */}
      <LogoutButton setProfileOpen={setProfileOpen}/>
          
      {/* Logout all devices */}
      <LogoutAllButton setProfileOpen={ setProfileOpen }/>
    </div>
  )
}

export default memo(menu)