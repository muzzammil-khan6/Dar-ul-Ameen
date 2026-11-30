import { memo } from 'react'
import { Link } from 'react-router-dom';
import Button from '../../../../common/Button';

const BookButton = (setMenuOpen) => {
  const isHomePage = location.pathname === "/";
  return (
    <div className={`${!isHomePage && "hidden"} md:hidden flex flex-col gap-4 pt-2 border-t border-border/50`}>
      <Link to="/teachers"
        onClick={() => setMenuOpen(!menuOpen)}>
        <Button variant="cta" className="w-full">
          Book an Introductory Class
        </Button>
      </Link>
    </div>
  )
}

export default memo(BookButton)
