import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

const BackButton = () => {

  const { t } = useTranslation();

  return (
    <div className="px-4 pt-2 pb-1 mb-6 w-44 border rounded-2xl ">
      <Link
        to="/teachers"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-primary transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t("teachers.backToSearch") || "Back to Find Tutors"}</span>
      </Link>
    </div>
  )
}

export default BackButton