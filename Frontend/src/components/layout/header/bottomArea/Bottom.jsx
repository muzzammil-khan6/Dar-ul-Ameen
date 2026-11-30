import BookButton from "./bookButton/BookButton";
import Languages from "./languageChanger/LanguageChanger.jsx";
import HomeLinks from "./homeLinks/HomeLinks.jsx";


const Bottom = ({ menuOpen, setMenuOpen }) => {
  
  const isHomePage = location.pathname === "/";
 
  return (
    <div className={`pb-4 ${!isHomePage && "sm:hidden"}`}>
      <div className="lg:hidden border-t border-border py-3 bg-ivory">
        <Languages/>
        <HomeLinks menuOpen={menuOpen} setMenuOpen={ setMenuOpen } />
      </div>
      <BookButton setMenuOpen={setMenuOpen} />
    </div>
  )
}

export default Bottom