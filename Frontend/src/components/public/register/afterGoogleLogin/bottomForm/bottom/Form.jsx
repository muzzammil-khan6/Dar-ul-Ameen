import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import Input from '../../../../../common/Input';
import { Lock, UserCheck } from 'lucide-react';
import { useSelector } from 'react-redux';
import Button from '../../../../../common/Button';

const Form = ({ googleAuth, formData, setFormData }) => {

  const { t } = useTranslation();
  const { isLoading } = useSelector((state) => state.auth);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };
  
  return (<>
    {/* Full Name */}
    <Input
      label={t("common.fullName")}
      name="fullName"
      value={formData.fullName}
      onChange={handleChange}
      placeholder="e.g. Tariq Mahmood"
      required
    />

    {/* Email (Locked from Google, strictly non-editable) */}
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="block text-sm font-medium text-slate-700">
          {t("common.email")} *
        </label>
        <span className="flex items-center gap-1 text-[11px] text-slate-400">
          <Lock className="w-3 h-3" />
          {t("auth.emailLockedNotice")}
        </span>
      </div>
      <input
        type="email"
        name="email"
        value={googleAuth.email}
        disabled
        readOnly
        className="w-full px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-lg text-sm text-slate-500 cursor-not-allowed select-none font-medium"
      />
    </div>

    {/* Phone */}
    <Input
      label={t("common.phone")}
      name="phone"
      value={formData.phone}
      onChange={handleChange}
      placeholder="+92 300 1234567"
      required
    />

    {/* City & Country */}
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <Input
        label={t("common.city")}
        name="city"
        value={formData.city}
        onChange={handleChange}
        placeholder="e.g. Karachi"
        required
      />
      <Input
        label={t("common.country")}
        name="country"
        value={formData.country}
        onChange={handleChange}
        placeholder="e.g. Pakistan"
        required
      />
    </div>

    {/* Preferred Language */}
    <div>
      <label className="block text-sm font-medium text-charcoal mb-1">
        {t("auth.selectLanguage")} *
      </label>
      <select
        name="preferredLanguage"
        value={formData.preferredLanguage}
        onChange={handleChange}
        className="w-full px-3.5 py-2 bg-white border border-border rounded-lg text-sm text-charcoal focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
      >
        <option value="English">English</option>
        <option value="Arabic">العربية (Arabic)</option>
        <option value="Urdu">اردو (Urdu)</option>
        <option value="Hindi">हिन्दी (Hindi)</option>
      </select>
    </div>

    {/* Password */}
    <Input
      label={t("common.password")}
      type="password"
      name="password"
      value={formData.password}
      onChange={handleChange}
      placeholder="At least 6 characters"
      required
    />

    <Button
      type="submit"
      variant="primary"
      loading={isLoading}
      className="w-full mt-2"
    >
      <UserCheck className="w-4 h-4 mr-2" />
      {t("auth.registerButton")}
    </Button>
    </>
  )
}

export default memo(Form)