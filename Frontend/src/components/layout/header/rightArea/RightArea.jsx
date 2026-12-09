import { memo }  from 'react'
import LanguageChanger from './languageChanger/LanguageChanger';
import HomeLink from './homeLink/HomeLink';
import LoginButton from './loginButton/LoginButton';
import WalletBadge from './walletBadge/WalletBadge';
import MessageButton from './messageButton/MessageButton';
import Profile_Menu from './profile&menu/Profile_Menu';
import { useSelector } from 'react-redux';
import NotificationBell from '../../../common/NotificationBell';
import { useLocation } from 'react-router-dom';

const RightArea = ({ isAuthenticated }) => {

  const location = useLocation();

  const { user, activeRole } = useSelector((state) => state.auth || {});
  const currentRole =
    activeRole || (Array.isArray(user?.role) ? user.role[0] : user?.role);

  const isHomePage = location.pathname === "/";

  return (
    <div className="flex items-center gap-3">
      {!isAuthenticated &&
        isHomePage && (
          <HomeLink/>
        )
      }
          
      <LanguageChanger isAuthenticated={isAuthenticated}/>          
      
      {!isAuthenticated && (
          <LoginButton/>
        )}
       {isAuthenticated &&
          <div className="flex items-center gap-3">
            {/* Wallet Balance Badge */}
            {currentRole !== "admin" && (
              <WalletBadge />
            )}
        
            {/* Notification Bell */}
            <NotificationBell />
                  
            {/* 1v1 Chat / Messages Icon */}
            <MessageButton/>
                  
            {/* Profile Avatar & Menu */}
          <Profile_Menu/>           
          </div>
        }
    </div>
  )
}

export default memo(RightArea)