import { Menu, X } from "lucide-react";
import { memo } from "react";


const MenuButton = ({ menuOpen, setMenuOpen, isAuthenticated }) => {

  const isHomePage = location.pathname === "/";
  
  return (
    <button
      type="button"
      onClick={() => setMenuOpen(!menuOpen)}
      className={`${!isAuthenticated && isHomePage && "lg:hidden"} ${!isAuthenticated && !isHomePage &&"sm:hidden"} ${isAuthenticated && menuOpen && "hidden"} p-2 rounded-lg text-charcoal hover:bg-sag50`}
    >
      {menuOpen ? (<X className="w-5 h-5" />)
        : ( <Menu className="w-5 h-5" />) }
    </button>
  )
}

export default memo(MenuButton)