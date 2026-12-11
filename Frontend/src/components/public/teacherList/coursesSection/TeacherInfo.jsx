import { MapPin, Star } from 'lucide-react';
import React, { memo } from 'react'
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

const TeacherInfo = ({ teacher, subject }) => {

  const { t } = useTranslation();

  const detailUrl = `/teachers/${teacher._id}?subject=${encodeURIComponent(subject.name)}${subject.grades?.[0] ? `&grade=${encodeURIComponent(subject.grades[0])}` : ""}`;

  const formatLastActive = (dateStr) => {
    if (!dateStr) return null;
    const now = new Date();
    const activeDate = new Date(dateStr);
    const diffMs = Math.max(0, now.getTime() - activeDate.getTime());
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 5) {
      return t("teachers.activeNow");
    }
    if (diffMins < 60) {
      return t("teachers.activeMinsAgo", { count: diffMins });
    }
    if (diffHours < 24) {
      return t("teachers.activeHoursAgo", { count: diffHours });
    }
    if (diffDays === 1) {
      return t("teachers.activeYesterday");
    }
    if (diffDays < 7) {
      return t("teachers.activeDaysAgo", { count: diffDays });
    }
    return t("teachers.activeOn", {
      date: activeDate.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
    });
  };  

  return (
    <>
    <div className="flex items-center gap-2 flex-wrap">
      <Link to={detailUrl} className="hover:text-primary transition-colors">
        <h3 className="text-lg font-bold text-charcoal hover:text-primary">
          {teacher.fullName}
        </h3>
      </Link>
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber/15 text-charcoal border border-amber/30">
        <Star className="w-3 h-3 text-amber fill-amber" />
        {teacher.avgRating || 5.0} ({teacher.totalReviews || 0})
      </span>
      {teacher.lastActive && (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-sage text-primary border border-border">
          <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0"></span>
          {formatLastActive(teacher.lastActive)}
        </span>
      )}
    </div>

    <p className="text-xs text-muted flex items-center gap-1 mt-1">
      <MapPin className="w-3 h-3 text-muted" />
      {teacher.city}, {teacher.country}
    </p>  
    </>
  )
}

export default memo(TeacherInfo)