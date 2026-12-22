import { memo} from "react";
import { useSelector } from "react-redux";
import { useLocation } from 'react-router-dom';
import HomeLinks from "./leftArea/HomeLinks"
import Logo from "./leftArea/Logo"
import MenuButton from "./leftArea/MenuButton"
import LanguageChanger from './rightArea/LanguageChanger';
import HomeLink from './rightArea/HomeLink';
import LoginButton from './rightArea/LoginButton';
import WalletBadge from './rightArea/WalletBadge';
import MessageButton from './rightArea/MessageButton';
import Profile_Menu from './rightArea/Profile_Menu';
import BookButton from "./bottomArea/BookButton";
import Languages from "./bottomArea/LanguageChanger";
import NotificationBell from '../../common/NotificationBell';


const Header = ({ menuOpen, setMenuOpen }) => {
  
  const location = useLocation();
  const isHomePage = location.pathname === "/";

  const { user, activeRole } = useSelector((state) => state.auth || {});
  const currentRole =
    activeRole || (Array.isArray(user?.role) ? user.role[0] : user?.role);

  const storedAccessToken =
    typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
  const storedRefreshToken =
    typeof window !== "undefined" ? localStorage.getItem("refreshToken") : null;
  const isAuthenticated = Boolean(
    user && (storedAccessToken || storedRefreshToken),
  );


  return (
    <div className="fixed z-40 bg-ivory font-sans text-charcoal flex-1 w-full flex flex-col">  
      <header className="sticky top-0 w-full border-b border-border shadow-xs">     
        <div className="w-full sm:px-6">
        {/* TOP AREA */}
          <div className="flex items-center justify-between h-16"> 
            {/* LEFT AREA: Dropdown Button + Logo  */}
            <div className="flex items-center sm:gap-3 lg:gap-6">
              <MenuButton menuOpen={menuOpen} setMenuOpen={ setMenuOpen } isAuthenticated={isAuthenticated} />
              <Logo/>
                        
              {!isAuthenticated &&
                <HomeLinks/>
              }
            </div>

          {/* Right: Languages + Wallet + Notifications + Profile */}
            <div className="flex items-center pr-4 gap-3">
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
                    {currentRole !== "admin" && (
                      <WalletBadge />
                    )}
                    <NotificationBell />
                    <MessageButton/>
                    <Profile_Menu/>           
                  </div>
                }
            </div>


          {/* BOTTOM AREA: Dropdown */}
            {!isAuthenticated && 
              menuOpen && (
                <div className={`pb-4 ${!isHomePage && "sm:hidden"}`}>
                  <div className="lg:hidden border-t border-border py-3 bg-ivory">
                    <Languages/>
                    <HomeLinks menuOpen={menuOpen} setMenuOpen={ setMenuOpen } />
                  </div>
                  <BookButton setMenuOpen={setMenuOpen} />
                </div>
              )
            }
          </div>
        </div>  
      </header>   
    </div> 
  )
}

export default memo(Header)