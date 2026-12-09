import { ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next';

const WarnMessage = () => {

  const { t } = useTranslation();
  
  return (
    <div className="p-4 bg-sage/50 border border-border rounded-xl text-xs text-charcoal leading-relaxed">
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-primary mt-0.5 shrink-0" />
        <span>{t("auth.googleRequiredNotice")}</span>
      </div>
    </div>
  )
}

export default WarnMessage