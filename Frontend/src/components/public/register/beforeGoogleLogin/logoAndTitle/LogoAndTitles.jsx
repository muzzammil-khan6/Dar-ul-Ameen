import { Gift, ShieldCheck } from 'lucide-react';
import { memo } from 'react'
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

const LogoAndTitles = ({ refCode }) => {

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
          <span>Invited by Friend (Referral: {refCode})</span>
        </div>
      )}
      <div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sage text-primary mb-3 border border-border">
          <ShieldCheck className="w-3.5 h-3.5" />
          {t("auth.step1Badge")}
        </span>
      </div>
      <h2 className="text-2xl sm:text-3xl font-bold text-charcoal tracking-tight">
        {t("auth.step1Title")}
      </h2>
      <p className="mt-2 text-xs sm:text-sm text-muted">
        {t("auth.step1Subtitle")}
      </p>
    </div>
  )
}

export default memo(LogoAndTitles)