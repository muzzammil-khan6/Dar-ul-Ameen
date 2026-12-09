import { CheckCircle2 } from 'lucide-react'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'

const Email = ({ googleAuth }) => {

  const { t } = useTranslation();
  
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-medium text-muted">
          {t("auth.googleVerifiedNotice")}
        </span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary text-white">
          <CheckCircle2 className="w-3 h-3" />
          {t("auth.googleVerifiedBadge")}
        </span>
      </div>
      <p className="text-xs sm:text-sm font-semibold text-charcoal truncate">
        {googleAuth.email}
      </p>
    </div>
  )
}

export default memo(Email)