import { memo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom';
import Button from '../../../../common/Button';
import { useTranslation } from 'react-i18next';

const LoginButton = () => {
  const location = useLocation();
  const isLoginPage = location.pathname === '/login';

  const { t } = useTranslation();



  return (
    <div className="flex items-center gap-2">
      {!isLoginPage &&
        <Link to="/login">
          <Button
            variant="secondary" size="sm"
          >
            {t("nav.login") || "Log In"}
          </Button>
        </Link>}
      {isLoginPage &&
        <Link to="/register">
          <Button
            variant="secondary" size="sm"
          >
            {t("nav.register") || "Register"}
          </Button>
        </Link>
      }
    </div>
  )
}

export default memo(LoginButton)