
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

const Languages = () => { 

  const isHomePage = location.pathname === "/";

  const { i18n } = useTranslation();
  
  const languages = [
    { code: "en", label: "English" },
    { code: "ar", label: "العربية" },
    { code: "ur", label: "اردو" },
    { code: "hi", label: "हिन्दी" },
  ];

  const toggleLanguage = () => {
    const nextLang = i18n.language === "ur" ? "en" : "ur";
    i18n.changeLanguage(nextLang);
  };   
  
  return (
    <div className={`${!isHomePage && "sm:hidden"} flex items-center justify-around py-2 border-b border-border/50`}>
      {languages.map((l) => (
        <button
          key={l.code}
          onClick={() => toggleLanguage(l.code)}
          className={`px-2 py-1 text-xs rounded transition-colors ${
            i18n.language === l.code
              ? "bg-primary text-white font-semibold"
              : "text-muted hover:text-charcoal"
          }`}
        >
          {l.label}
        </button>
      ))}
    </div>
  )
}

export default memo(Languages)