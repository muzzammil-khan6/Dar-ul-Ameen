import { useTranslation } from 'react-i18next'

const Header = () => {

  const { t } = useTranslation();
  return (
    <div className="mb-8">
    <h1 className="text-2xl sm:text-3xl font-bold text-charcoal">
      {t("teachers.pageTitle")}
    </h1>
    <p className="text-sm text-muted mt-1">
      {t("teachers.pageSubtitle")}
    </p>
  </div>
  )
}

export default Header