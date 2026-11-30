import { memo} from "react";
import { useSelector } from "react-redux";
import Bottom from "./header/bottomArea/Bottom";
import LeftArea from "./header/leftArea/LeftArea";
import RightArea from "./header/rightArea/RightArea";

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
    <div className="bg-ivory font-sans text-charcoal flex-1 min-w-0 flex flex-col">  
      <header className="sticky top-0 z-40 w-full border-b border-border shadow-xs">     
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