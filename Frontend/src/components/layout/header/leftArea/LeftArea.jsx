import { memo } from "react"
import HomeLinks from "./homeLinks/HomeLinks"
import Logo from "./logo/Logo"
import MenuButton from "./menuButton/MenuButton"

const LeftArea = ({ menuOpen, setMenuOpen, isAuthenticated }) => {
  return (
    <div className="flex items-center gap-4 lg:gap-6">
      <MenuButton menuOpen={menuOpen} setMenuOpen={ setMenuOpen } isAuthenticated={isAuthenticated} />
      <Logo/>
                
      {!isAuthenticated &&
        <HomeLinks/>
      }
    </div>
  )
}

export default memo(LeftArea)