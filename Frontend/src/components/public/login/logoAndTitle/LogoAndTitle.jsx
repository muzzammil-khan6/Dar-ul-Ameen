import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom"

const LogoAndTitle = () => {
  
  const { t } = useTranslation();

  return (
    <div className="text-center">
      <Link to="/" className="inline-block">
        <img
          src="https://ik.imagekit.io/muzzammilk6/Dar-ul-Ameen/logo-full-transparent_IzYCm2xNh7.png"
          className="h-20 w-auto mx-auto mt-4 -mb-4 object-cover object-center select-none"
          alt="Dar-ul-Ameen"
          draggable={false}
        />  
      </Link>
      <h2 className="text-2xl sm:text-3xl font-bold text-charcoal tracking-tight">
        {t("auth.loginTitle")}
      </h2>
      <p className="mt-2 text-xs sm:text-sm text-muted">
        {t("auth.loginSubtitle")}
      </p>
    </div>
  )
}

export default LogoAndTitle