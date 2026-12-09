import { useState } from 'react';
import { LogIn } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import Input from '../../../common/Input';
import Button from '../../../common/Button';
import ErrorState from '../../../common/ErrorState';
import Card from '../../../common/Card';
import { loginUser } from '../../../../store/slices/authSlice';

const Form = () => {

  const { t } = useTranslation();
  const dispatch = useDispatch();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });  
 
  const { isLoading, isError, message } = useSelector(
    (state) => state.auth,
  );

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    dispatch(loginUser(formData));
  };  

  return (
    <Card className="p-8 bg-white border border-border rounded-xl shadow-xs">
      {isError && <ErrorState message={message} className="mb-4" />}
      {/* Direct Email / Password Login Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label={t("common.email")}
          type="email"
          name="email"
          value={formData.email}
          onChange={handleChange}
          placeholder="you@example.com"
          required
        />
        <Input
          label={t("common.password")}
          type="password"
          name="password"
          value={formData.password}
          onChange={handleChange}
          placeholder="••••••••"
          required
        />
        <Button
          type="submit"
          variant="primary"
          loading={isLoading}
          className="w-full"
        >
          <LogIn className="w-4 h-4 mr-2" />
          {t("auth.loginButton")}
        </Button>
      </form>
      <div className="mt-6 text-center text-xs text-muted">
        {t("auth.dontHaveAccount")}{" "}
        <Link
          to="/register"
          className="font-semibold text-primary hover:text-primaryDark transition-colors"
        >
          {t("auth.registerButton")}
        </Link>
      </div>
    </Card>
  )
}

export default Form