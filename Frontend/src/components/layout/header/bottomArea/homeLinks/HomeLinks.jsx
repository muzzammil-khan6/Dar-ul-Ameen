import { memo } from 'react';
import { Link } from 'react-router-dom';

const Homes = ({ menuOpen, setMenuOpen }) => {
  
  const isHomePage = location.pathname === "/";
  
  const nav = [
    ["Programs", "programs"],
    ["How It Works", "how-it-works"],
    // ["Our Teachers", "teachers"],
    ["Our Vision", "vision"],
  ]; 
  
  return (
    <div className="md:hidden flex flex-col gap-4 pt-4 items-center">
        {isHomePage ? (
          nav.map(([label, id]) => (
            <a
              key={id}
              href={"#" + id}
              onClick={() => setMenuOpen(!menuOpen)}
              className="px-3 py-2 rounded-lg text-sm font-medium text-charcoal hover:bg-sage/40 hover:text-primary transition-colors"
            >
              {label}
            </a>
          ))
        ) : (
          <Link
            to="/"
            onClick={() => setMenuOpen(!menuOpen)}
            className="hidden px-3 py-2 rounded-lg text-sm font-medium text-charcoal hover:bg-sage/40 hover:text-primary transition-colors"
          >
            Home
          </Link>              
        )}
        </div>
  )
}

export default memo(Homes)