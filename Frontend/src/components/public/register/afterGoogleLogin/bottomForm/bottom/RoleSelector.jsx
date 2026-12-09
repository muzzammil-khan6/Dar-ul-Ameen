import React, { memo } from 'react'
import { useTranslation } from 'react-i18next'

const RoleSelector = ({ formData, setFormData }) => {

  const { t } = useTranslation();

  const handleRoleSelect = (selectedRole) => {
    setFormData({ ...formData, role: selectedRole });
  };

  return (
    <div>
      <label className="block text-xs font-semibold text-charcoal uppercase tracking-wider mb-2">
        {t("auth.roleSelect")} *
      </label>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => handleRoleSelect("student")}
          className={`p-3 rounded-lg border text-sm font-semibold transition-all cursor-pointer text-center ${
            formData.role === "student"
              ? "border-primary bg-sage/60 text-primary ring-2 ring-primary"
              : "border-border bg-white text-muted hover:border-slate-300"
          }`}
        >
          🎓 {t("nav.student")}
        </button>
        <button
          type="button"
          onClick={() => handleRoleSelect("teacher")}
          className={`p-3 rounded-lg border text-sm font-semibold transition-all cursor-pointer text-center ${
            formData.role === "teacher"
              ? "border-primary bg-sage/60 text-primary ring-2 ring-primary"
              : "border-border bg-white text-muted hover:border-slate-300"
          }`}
        >
          👨‍🏫 {t("nav.teacher")}
        </button>
      </div>
    </div>
  )
}

export default memo(RoleSelector)