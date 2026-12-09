import { memo } from 'react';
import Card from '../../../common/Card';
import { useTranslation } from 'react-i18next';
import LogoAndTitles from './logoAndTitle/LogoAndTitles';
import WarnMessage from './card/WarnMessage';
import GoogleButton from './card/GoogleButton';
import LoginButton from './card/LoginButton';

const GoogleLoginScreen = ({ refCode }) => {

  const { t } = useTranslation();


  {/* Development / Testing quick helper */}
  const handleMockGoogleLogin = () => {
    window.location.href = `${import.meta.env.VITE_API_URL}/auth/google/mock`;
  };  
  
  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-ivory">
      <div className="max-w-md w-full space-y-6">
        <LogoAndTitles refCode={refCode} />
        <Card className="p-8 space-y-6 bg-white border border-border rounded-xl shadow-xs">
          <WarnMessage />
          {/* Mandatory Google Button */}
          <GoogleButton />

          {/* Development / Testing quick helper */}
          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={handleMockGoogleLogin}
              className="text-xs text-slate-500 hover:text-blue-600 transition-colors cursor-pointer"
            >
              ⚙️ {t("auth.devMockGoogle")}
            </button>
          </div>

          <LoginButton />
        </Card>
      </div>
      </div>
  )
}

export default memo(GoogleLoginScreen)