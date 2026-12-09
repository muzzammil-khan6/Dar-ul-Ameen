import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

const LoginButton = () => {

  const { t } = useTranslation();

  return (
    <div className="pt-2 border-t border-slate-100 text-center text-xs text-slate-500">
      {t("auth.alreadyHaveAccount")}{" "}
      <Link
        to="/login"
        className="font-semibold text-blue-600 hover:text-blue-700 ml-1"
      >
        {t("auth.loginButton")}
      </Link>
    </div>
  )
}

export default LoginButton