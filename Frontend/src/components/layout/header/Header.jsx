import { memo} from "react";
import { useSelector } from "react-redux";
import Bottom from "./bottomArea/Bottom";
import LeftArea from "./leftArea/LeftArea";
import RightArea from "./rightArea/RightArea";

const Header = ({menuOpen , setMenuOpen }) => {
  
  const { user } = useSelector((state) => state.auth || {});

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
        <div className="max-w-7xl  px-4 sm:px-6">
        {/* TOP AREA */}
          <div className="flex items-center justify-between h-16"> 
            {/* LEFT AREA: Dropdown Button + Logo  */}
              <LeftArea menuOpen={ menuOpen } setMenuOpen={ setMenuOpen } isAuthenticated={isAuthenticated}/>  

            {/* Right: Languages + Wallet + Notifications + Profile */}
              <RightArea isAuthenticated={isAuthenticated} />


            {/* BOTTOM AREA: Dropdown */}
              {!isAuthenticated && 
                menuOpen && (
                  <Bottom menuOpen={ menuOpen }  setMenuOpen={setMenuOpen}  />
                )
              }
          </div>
        </div>  
      </header>   
    </div> 
  )
}

export default memo(Header)