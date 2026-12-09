import { memo, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

const HomeLinks = () => {
  const location = useLocation();
  const isHomePage = location.pathname === '/';
  
  
  
   const nav = [
    ["Programs", "programs"],
    ["How It Works", "how-it-works"],
    // ["Our Teachers", "teachers"],
    ["Our Vision", "vision"],
  ]; 
  
  return (
    <nav className="flex items-center gap-4">
      {isHomePage ? (
        nav.map(([label, id]) => (
        <a
          key={id}
          href={"#" + id}
          className="hidden md:block text-sm font-medium text-charcoal/80 hover:text-primartransition-colors"
        >
          {label}
        </a>
      ))
    ) : (
        <Link
          to="/"
          className="text-sm font-medium text-charcoal/80 hover:text-primary transition-colors"
        >
          Home
        </Link>
      )}
    </nav>
  )
}
export default memo(HomeLinks)