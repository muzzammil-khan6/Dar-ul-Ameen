import { memo }  from 'react'
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

const column2 = () => {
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
            <div className="px-8 flex flex-col gap-4">
              <p className="text-base font-semibold text-white">
              Languages
            </p> 
            <div className="flex flex-col gap-3">
              {languages.map((l) => (
                <Link
                  key={l.code}
                  onClick={() =>   toggleLanguage(l.code)}
                  className={`text-base hover:text-amber hover:underline hover:decoration-amber underline-offset-4 transition-colors text-left ${
                    i18n.language === l.code
                      ? "bg-primary text-white"
                      : "text-muted hover:text-charcoal"
                  }`}
                >
                  {l.label}
                </Link>
              ))}
            </div>
        </div>
  )
}

export default memo(column2)