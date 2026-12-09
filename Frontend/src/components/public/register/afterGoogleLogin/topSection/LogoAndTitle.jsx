import {memo} from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Gift } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const LogoAndTitle = ({ refCode }) => {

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
      {refCode && (
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sage text-primary mb-3 shadow-xs border border-border">
          <Gift className="w-3.5 h-3.5 text-primary" />
          <span>Referred by Friend ({refCode})</span>
        </div>
      )}
      <div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sage text-primary mb-3 border border-border">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {t("auth.step2Badge")}
        </span>
      </div>
      <h2 className="text-2xl sm:text-3xl font-bold text-charcoal tracking-tight">
        {t("auth.step2Title")}
      </h2>
      <p className="mt-2 text-xs sm:text-sm text-muted">
        {t("auth.step2Subtitle")}
      </p>
    </div>
  )
}

export default memo(LogoAndTitle)