import { memo } from "react";
import BottomLegalBar from "./bottomBar/BottomLegalBar";
import { useSelector } from "react-redux";
import Column1 from "./main-columns/column1";
import Column2 from "./main-columns/column2";
import Column3 from "./main-columns/column3";
import Column4 from "./main-columns/column4";
import Column5 from "./main-columns/column5";



function Footer() {

  const { user } = useSelector((state) => state.auth || {});
  const storedAccessToken =
    typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
  const storedRefreshToken =
    typeof window !== "undefined" ? localStorage.getItem("refreshToken") : null;
  
  const isAuthenticated = Boolean(
    user && (storedAccessToken || storedRefreshToken),
  );

  return (
    <footer className="bg-primary text-white select-none py-8 lg:pt-12 w-screen px-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-8 ">  
        {/* Column 1: Brand (456fr equivalent) */}
        <Column1/>      
        {/* Column 2: Languages (224fr equivalent) */}
        <Column2/>      
        {/* Column 3: Explore (224fr equivalent) */}
        {/* Column 4: Learning (224fr equivalent) */}
        {!isAuthenticated && 
        <>
          <Column3 />
          <Column4 />
        </>
        }
          {/* Column 5: Help (224fr equivalent) */}
          <Column5/>
      </div>
      <BottomLegalBar/>
    </footer>
  );
}

export default memo(Footer);
