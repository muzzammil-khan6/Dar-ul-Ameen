import { CheckCircle, MapPin, Star } from 'lucide-react'
import {memo} from 'react'
import { useTranslation } from 'react-i18next'
import Card from '../../../common/Card';

const TeacherCard = ({ teacher }) => {

  const { t } = useTranslation();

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
    <Card className="p-6">
      <div className="flex flex-col sm:flex-row items-start gap-5">
        <img
          src={
            teacher.picture ||
            "https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_960_720.png"
          }
          alt={teacher.fullName}
          className="w-24 h-24 rounded-2xl object-cover border border-slate-200"
        />

        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold text-slate-900">
              {teacher.fullName}
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-50 text-green-700 border border-green-200">
              <CheckCircle className="w-3.5 h-3.5" />
              Verified Tutor
            </span>
            {teacher.lastActive && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                {formatLastActive(teacher.lastActive)}
              </span>
            )}
          </div>

          <p className="text-xs text-slate-500 flex items-center gap-1 mt-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            {teacher.city}, {teacher.country}
          </p>

          <div className="flex items-center gap-4 mt-3 text-xs text-slate-600">
            <div className="flex items-center gap-1 font-semibold text-slate-900">
              <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
              <span>{teacher.avgRating || 5.0}</span>
              <span className="text-slate-400 font-normal">
                ({teacher.totalReviews || 0} reviews)
              </span>
            </div>

            <span>•</span>

            <div>
              <span className="font-semibold text-slate-900">
                {teacher.totalClassesCompleted || 0}
              </span>{" "}
              classes completed
            </div>
          </div>
        </div>
      </div>

      {/* Bio */}
      <div className="mt-6 pt-6 border-t border-slate-100">
        <h3 className="text-sm font-bold text-slate-900 mb-2">
          {t("teacherProfile.about")}
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
          {teacher.bio ||
            "Experienced educator passionate about structured learning and top academic results."}
        </p>
      </div>
    </Card>
  )
}

export default memo(TeacherCard)