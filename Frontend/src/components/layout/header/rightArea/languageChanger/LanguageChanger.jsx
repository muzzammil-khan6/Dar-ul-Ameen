
import React, { memo } from 'react';
import { useTranslation } from 'react-i18next';

const Languages = ({ isAuthenticated }) => { 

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
    <div className={`${!isAuthenticated && !isHomePage ? "sm:flex" : "lg:flex"} hidden items-center text-xs font-medium border border-border rounded-lg p-1 bg-sage/40`}>
      {languages.map((l, idx) => (
        <React.Fragment key={l.code}>
          <button
            type="button"
            onClick={() => toggleLanguage(l.code)}
            className={`px-2 py-1 rounded transition-colors ${
              i18n.language === l.code
              ? "bg-white text-primary font-semibold shadow-2xs"
              : "text-muted hover:text-charcoal"
            }`}
          >
            {l.label}
          </button>
          {idx < languages.length - 1 && (
            <span className="text-border px-0.5">|</span>
          )}
        </React.Fragment>
      ))}
    </div>
  )
}

export default memo(Languages)